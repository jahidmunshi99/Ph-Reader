//! Where things are on a page, and cutting areas out of lines and shapes.

/// How many straight lines stand for a curve.
const PARTS_OF_CURVE: u32 = 24;

pub(super) type Point = [f64; 2];
/// Left, bottom, right and top.
pub(super) type Area = [f64; 4];

/// Turns points of one space into points of another, as `cm` has it.
#[derive(Debug, Clone, Copy, PartialEq)]
pub(super) struct Matrix(pub [f64; 6]);

impl Matrix {
    pub const SAME: Self = Self([1.0, 0.0, 0.0, 1.0, 0.0, 0.0]);

    /// First this one, then the other.
    pub fn then(self, other: Self) -> Self {
        let [a, b, c, d, e, f] = self.0;
        let [x, y] = other.turn([a, b]);
        let [z, w] = other.turn([c, d]);
        let [s, t] = other.at([e, f]);
        Self([x, y, z, w, s, t])
    }

    /// Where a point is.
    pub fn at(self, point: Point) -> Point {
        let [x, y] = self.turn(point);
        [x + self.0[4], y + self.0[5]]
    }

    fn turn(self, [x, y]: Point) -> Point {
        let [a, b, c, d, ..] = self.0;
        [a * x + c * y, b * x + d * y]
    }

    /// The way back, when there is one.
    pub fn back(self) -> Option<Self> {
        let [a, b, c, d, e, f] = self.0;
        let size = a * d - b * c;
        if !size.is_normal() || !(1.0 / size).is_finite() {
            return None;
        }
        let turned = Self([d / size, -b / size, -c / size, a / size, 0.0, 0.0]);
        let [x, y] = turned.turn([-e, -f]);
        Some(Self([d / size, -b / size, -c / size, a / size, x, y]))
    }

    /// The four corners of an area, in order.
    pub fn corners(self, [left, bottom, right, top]: Area) -> [Point; 4] {
        [[left, bottom], [right, bottom], [right, top], [left, top]].map(|point| self.at(point))
    }
}

/// The smallest area around points.
pub(super) fn around(points: &[Point]) -> Area {
    let none = [
        f64::INFINITY,
        f64::INFINITY,
        f64::NEG_INFINITY,
        f64::NEG_INFINITY,
    ];
    points.iter().fold(none, |[l, b, r, t], [x, y]| {
        [l.min(*x), b.min(*y), r.max(*x), t.max(*y)]
    })
}

/// Whether a shape with four sides, which can be flat, and an area have a point in common.
pub(super) fn meet(shape: &[Point; 4], area: Area) -> bool {
    let corners = Matrix::SAME.corners(area);
    // Two such shapes are apart when a line between them is.
    let mut directions = vec![[1.0, 0.0], [0.0, 1.0]];
    for at in 0..2 {
        let [from, to] = [shape[at], shape[at + 1]];
        directions.push([to[1] - from[1], from[0] - to[0]]);
    }
    directions.iter().all(|[x, y]| {
        let reach = |points: &[Point; 4]| {
            let places = points.map(|point| point[0] * x + point[1] * y);
            places
                .iter()
                .fold((f64::INFINITY, f64::NEG_INFINITY), |(low, high), place| {
                    (low.min(*place), high.max(*place))
                })
        };
        let (low, high) = reach(shape);
        let (from, to) = reach(&corners);
        low <= to && from <= high
    })
}

/// A line of points, with curves as many short lines.
#[derive(Debug, Clone, Default, PartialEq)]
pub(super) struct Outline {
    pub points: Vec<Point>,
    pub is_closed: bool,
}

/// What is drawn by `m`, `l`, `c`, `h` and `re`, in the space of the page.
#[derive(Debug, Clone, Default)]
pub(super) struct Path {
    pub outlines: Vec<Outline>,
}

impl Path {
    pub fn begin(&mut self, point: Point) {
        self.outlines.push(Outline {
            points: vec![point],
            is_closed: false,
        });
    }

    fn open(&mut self) -> Option<&mut Outline> {
        let last = self.outlines.last()?;
        if last.is_closed {
            // The next line begins where the closed one did.
            let first = *last.points.first()?;
            self.begin(first);
        }
        self.outlines.last_mut()
    }

    /// Gives false when there is no point to begin at.
    pub fn line(&mut self, to: Point) -> bool {
        let Some(outline) = self.open() else {
            return false;
        };
        outline.points.push(to);
        true
    }

    pub fn last(&self) -> Option<Point> {
        let last = self.outlines.last()?;
        if last.is_closed {
            last.points.first().copied()
        } else {
            last.points.last().copied()
        }
    }

    pub fn curve(&mut self, one: Point, two: Point, to: Point) -> bool {
        let Some(from) = self.last() else {
            return false;
        };
        (1..=PARTS_OF_CURVE).all(|part| {
            let t = f64::from(part) / f64::from(PARTS_OF_CURVE);
            let s = 1.0 - t;
            let along = |at: usize| {
                s * s * s * from[at]
                    + 3.0 * s * s * t * one[at]
                    + 3.0 * s * t * t * two[at]
                    + t * t * t * to[at]
            };
            self.line([along(0), along(1)])
        })
    }

    pub fn close(&mut self) {
        if let Some(last) = self.outlines.last_mut() {
            last.is_closed = true;
        }
    }

    pub fn is_empty(&self) -> bool {
        self.outlines.is_empty()
    }

    /// Whether a line of it goes through an area. One that only goes around the area does not.
    pub fn touches(&self, area: Area) -> bool {
        self.outlines.iter().any(|outline| {
            let first = outline.points.first().into_iter().copied();
            let is_dot = outline.points.len() == 1;
            // Shapes that are filled are closed even when they do not say so.
            let points: Vec<_> = outline.points.iter().copied().chain(first).collect();
            points
                .windows(2)
                .any(|pair| inside(pair[0], pair[1], area).is_some())
                || (is_dot && inside(points[0], points[0], area).is_some())
        })
    }

    /// The filled shape without an area.
    pub fn without(&self, area: Area) -> Self {
        let [left, bottom, right, top] = area;
        // Beside the area, and then above and below it.
        const ALL: f64 = f64::INFINITY;
        let around = [
            [-ALL, -ALL, left, ALL],
            [right, -ALL, ALL, ALL],
            [left, -ALL, right, bottom],
            [left, top, right, ALL],
        ];
        let mut outlines = Vec::new();
        for part in around {
            for outline in &self.outlines {
                let points = within(&outline.points, part);
                if points.len() > 2 {
                    outlines.push(Outline {
                        points,
                        is_closed: true,
                    });
                }
            }
        }
        Self { outlines }
    }

    /// The lines without what is in an area.
    pub fn lines_without(&self, area: Area) -> Self {
        let mut cut = Self::default();
        for outline in &self.outlines {
            let first = outline.points.first().filter(|_| outline.is_closed);
            let points: Vec<_> = outline.points.iter().chain(first).copied().collect();
            let is_hit = points
                .windows(2)
                .any(|pair| inside(pair[0], pair[1], area).is_some());
            if !is_hit {
                if points.len() > 1 || inside(points[0], points[0], area).is_none() {
                    cut.outlines.push(outline.clone());
                }
                continue;
            }
            let mut is_drawing = false;
            for pair in points.windows(2) {
                let (from, to) = (pair[0], pair[1]);
                let along = |t: f64| {
                    [
                        from[0] + (to[0] - from[0]) * t,
                        from[1] + (to[1] - from[1]) * t,
                    ]
                };
                let (enters, leaves) = inside(from, to, area).unwrap_or((1.0, 1.0));
                if enters > 0.0 {
                    if !is_drawing {
                        cut.begin(from);
                    }
                    cut.line(along(enters));
                }
                is_drawing = enters >= 1.0;
                if leaves < 1.0 {
                    cut.begin(along(leaves));
                    cut.line(to);
                    is_drawing = true;
                }
            }
        }
        cut
    }

    /// Writes it in the space that `back` leads to.
    pub fn write(&self, back: Matrix, to: &mut Vec<u8>) {
        use super::content::decimal;
        for outline in &self.outlines {
            for (at, point) in outline.points.iter().enumerate() {
                let [x, y] = back.at(*point);
                let operator = if at == 0 { "m" } else { "l" };
                to.extend(format!("{} {} {operator}\n", decimal(x), decimal(y)).bytes());
            }
            if outline.is_closed {
                to.extend(b"h\n");
            }
        }
    }
}

/// Which part of a line, from 0 to 1, is inside an area. Nothing when it only touches its edge.
fn inside(from: Point, to: Point, [left, bottom, right, top]: Area) -> Option<(f64, f64)> {
    let (mut enters, mut leaves) = (0.0_f64, 1.0_f64);
    for (start, end, low, high) in [(from[0], to[0], left, right), (from[1], to[1], bottom, top)] {
        let way = end - start;
        if way == 0.0 {
            if start <= low || start >= high {
                return None;
            }
            continue;
        }
        let (a, b) = ((low - start) / way, (high - start) / way);
        enters = enters.max(a.min(b));
        leaves = leaves.min(a.max(b));
    }
    let is_dot = from == to;
    (is_dot || leaves - enters > 1e-9).then_some((enters, leaves))
}

/// The part of a closed shape that is in an area, whose sides can be endlessly far away.
fn within(points: &[Point], [left, bottom, right, top]: Area) -> Vec<Point> {
    let mut points = points.to_vec();
    for (axis, limit, keeps_more) in [
        (0, left, true),
        (0, right, false),
        (1, bottom, true),
        (1, top, false),
    ] {
        if limit.is_infinite() {
            continue;
        }
        let is_in = |point: Point| (point[axis] >= limit) == keeps_more || point[axis] == limit;
        let mut kept = Vec::new();
        let Some(mut before) = points.last().copied() else {
            break;
        };
        for point in points {
            if is_in(point) != is_in(before) {
                let t = (limit - before[axis]) / (point[axis] - before[axis]);
                let mut crossing = [0, 1].map(|at| before[at] + (point[at] - before[at]) * t);
                crossing[axis] = limit;
                kept.push(crossing);
            }
            if is_in(point) {
                kept.push(point);
            }
            before = point;
        }
        points = kept;
    }
    points
}

#[cfg(test)]
mod tests {
    use super::*;

    const HOLE: Area = [4.0, 4.0, 6.0, 6.0];

    fn path(points: &[Point], is_closed: bool) -> Path {
        Path {
            outlines: vec![Outline {
                points: points.to_vec(),
                is_closed,
            }],
        }
    }

    fn size(path: &Path) -> f64 {
        let size = |points: &[Point]| {
            let next = points.iter().cycle().skip(1);
            let parts = points.iter().zip(next);
            parts.map(|(a, b)| a[0] * b[1] - b[0] * a[1]).sum::<f64>() / 2.0
        };
        path.outlines
            .iter()
            .map(|outline| size(&outline.points))
            .sum()
    }

    #[test]
    fn a_line_loses_what_is_in_the_area() {
        let cut = path(&[[0.0, 5.0], [10.0, 5.0], [10.0, 9.0]], false).lines_without(HOLE);
        let points: Vec<_> = cut
            .outlines
            .iter()
            .map(|line| line.points.clone())
            .collect();
        assert_eq!(points[0], [[0.0, 5.0], [4.0, 5.0]]);
        assert_eq!(points[1], [[6.0, 5.0], [10.0, 5.0], [10.0, 9.0]]);
        assert_eq!(points.len(), 2);
        let inside = path(&[[4.5, 5.0], [5.5, 5.0]], false).lines_without(HOLE);
        assert!(inside.is_empty());
    }

    #[test]
    fn a_filled_shape_loses_the_area() {
        let square = path(&[[0.0, 5.0], [10.0, 5.0], [10.0, 9.0], [0.0, 9.0]], true);
        assert!(square.touches(HOLE));
        let cut = square.without(HOLE);
        assert!((size(&cut) - 38.0).abs() < 1e-9);
        assert!(!cut.touches(HOLE));
    }

    #[test]
    fn a_shape_around_the_area_does_not_touch_it() {
        let page = [[0.0, 0.0], [10.0, 0.0], [10.0, 10.0], [0.0, 10.0]];
        assert!(!path(&page, true).touches(HOLE));
        // Side by side.
        let beside = [[0.0, 4.0], [4.0, 4.0], [4.0, 6.0], [0.0, 6.0]];
        assert!(!path(&beside, true).touches(HOLE));
    }

    #[test]
    fn a_turned_shape_can_pass_the_area() {
        let near = [[6.0, 7.5], [7.5, 6.0], [9.0, 7.5], [7.5, 9.0]];
        assert!(!meet(&near, HOLE));
        assert!(meet(&near.map(|[x, y]| [x - 1.5, y - 1.5]), HOLE));
        // A flat one, such as a letter without a width.
        assert!(meet(
            &[[5.0, 0.0], [5.0, 0.0], [5.0, 9.0], [5.0, 9.0]],
            HOLE
        ));
    }

    #[test]
    fn a_matrix_can_be_undone() {
        let matrix = Matrix([2.0, 1.0, -1.0, 3.0, 5.0, 7.0]);
        let back = matrix.back().map(|back| back.at(matrix.at([3.0, 4.0])));
        assert!(back.is_some_and(|[x, y]| (x - 3.0).abs() + (y - 4.0).abs() < 1e-9));
        assert_eq!(Matrix([1.0, 1.0, 1.0, 1.0, 0.0, 0.0]).back(), None);
    }
}
