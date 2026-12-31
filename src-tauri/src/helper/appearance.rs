//! Draws marks as PDF content, so that every program shows them the same. The interface draws the
//! same shapes before they are saved, in `src/features/review/MarkShape.jsx`.

use std::fmt::Write;

use super::marks::{Font, Kind, Mark, OwnWords, Rect, color_parts};

/// Every font that a drawing can name, and what it is called in a PDF.
pub(super) const FONTS: [(&str, &str); 12] = [
    ("/Helv", "/Helvetica"),
    ("/HeBo", "/Helvetica-Bold"),
    ("/HeOb", "/Helvetica-Oblique"),
    ("/HeBO", "/Helvetica-BoldOblique"),
    ("/TiRo", "/Times-Roman"),
    ("/TiBo", "/Times-Bold"),
    ("/TiIt", "/Times-Italic"),
    ("/TiBI", "/Times-BoldItalic"),
    ("/Cour", "/Courier"),
    ("/CoBo", "/Courier-Bold"),
    ("/CoOb", "/Courier-Oblique"),
    ("/CoBO", "/Courier-BoldOblique"),
];

/// Finds the font of a text box in [`FONTS`].
fn font_of(mark: &Mark) -> &'static str {
    font_name(mark.font, mark.is_bold, mark.is_italic)
}

pub(super) fn font_name(font: Font, is_bold: bool, is_italic: bool) -> &'static str {
    let family = match font {
        Font::Sans => 0,
        Font::Serif => 4,
        Font::Mono => 8,
    };
    let style = usize::from(is_bold) + 2 * usize::from(is_italic);
    FONTS[family + style].0
}

/// Writes one line of words. `matrix` says where it begins, how large it is and how it is turned; the
/// size of the letters is one unit before that.
pub(super) fn line(
    words: &str,
    (font, is_bold): (Font, bool),
    color: [f64; 3],
    matrix: [f64; 6],
) -> Result<String, NoSuchSign> {
    let mut pen = Pen::default();
    pen.color(color);
    pen.word("BT");
    pen.font(font_name(font, is_bold, false), 1.0);
    pen.matrix(matrix, "Tm");
    pen.letters(words)?;
    pen.word("ET");
    Ok(pen.0)
}

/// Draws the picture `/Im`, which is one unit wide and high, with a matrix.
pub(super) fn picture(matrix: [f64; 6]) -> String {
    let mut pen = Pen::default();
    pen.matrix(matrix, "cm");
    pen.word("/Im Do");
    pen.0
}

/// Distance between lines of a text box, for each unit of the size of its words.
const LINE_HEIGHT: f64 = 1.2;
/// Where the words stand in their line, from its top.
const BASELINE: f64 = 0.95;
/// Free space around the words of a text box.
pub(super) const PADDING: f64 = 3.0;
/// Length of the head of an arrow, for each unit of the width of its line.
const HEAD: f64 = 4.5;

/// The drawing of a mark.
pub(super) struct Drawing {
    pub content: String,
    /// The space that is drawn in.
    pub space: Rect,
    /// Quarter turns against the clock that make it upright on a turned page.
    pub turns: u32,
    /// Whether it is a marker, which leaves the words below readable.
    pub is_marker: bool,
}

/// A sign that the fonts for text boxes and stamps do not have.
#[derive(Debug, PartialEq, Eq)]
pub(super) struct NoSuchSign;

/// Draws a mark. `turns` says how often the page is turned to the right when it is shown.
pub(super) fn draw(mark: &Mark, turns: u32) -> Result<Drawing, NoSuchSign> {
    let color = color_parts(&mark.color).unwrap_or_default();
    let mut pen = Pen::default();
    let [left, bottom, right, top] = mark.rect;
    // Width and height as the person sees them.
    let (width, height) = match turns % 2 {
        0 => (right - left, top - bottom),
        _ => (top - bottom, right - left),
    };
    let is_upright = matches!(
        mark.kind,
        Kind::Note | Kind::TextBox | Kind::Stamp | Kind::Image
    );
    pen.color(color);
    let fill = mark.fill.as_deref().and_then(color_parts);
    if let Some(fill) = fill {
        pen.put(&fill, "rg");
    }
    // A line without a width is not drawn, although PDF would draw a very thin one.
    let end = match (fill.is_some(), mark.width > 0.0) {
        (true, true) => "B",
        (true, false) => "f",
        (false, true) => "S",
        (false, false) => "n",
    };
    pen.put(&[mark.width], "w");
    match mark.kind {
        Kind::Highlight => {
            for [x1, y1, x2, y2, x3, y3, x4, y4] in &mark.quads {
                pen.polygon(&[(*x1, *y1), (*x2, *y2), (*x4, *y4), (*x3, *y3)], "f");
            }
        }
        Kind::Underline | Kind::StrikeThrough => {
            for [x1, y1, x2, y2, x3, y3, x4, y4] in &mark.quads {
                // From the lower edge towards the upper one.
                let part = if mark.kind == Kind::Underline {
                    0.08
                } else {
                    0.45
                };
                let between = |low: f64, high: f64| low + (high - low) * part;
                let thickness = ((x1 - x3).hypot(y1 - y3) * 0.07).max(0.5);
                pen.put(&[thickness], "w");
                pen.polyline(&[
                    between(*x3, *x1),
                    between(*y3, *y1),
                    between(*x4, *x2),
                    between(*y4, *y2),
                ]);
                pen.word("S");
            }
        }
        Kind::Drawing => {
            pen.word("1 J 1 j");
            for stroke in &mark.strokes {
                pen.polyline(stroke);
                pen.word("S");
            }
        }
        Kind::Rectangle => {
            let half = mark.width / 2.0;
            let inner = [
                left + half,
                bottom + half,
                right - left - mark.width,
                top - bottom - mark.width,
            ];
            pen.put(&inner, "re");
            pen.word(end);
        }
        Kind::Cover => {
            pen.put(&[left, bottom, right - left, top - bottom], "re f");
        }
        Kind::Image => pen.put(&[width, 0.0, 0.0, height, 0.0, 0.0], "cm /Im Do"),
        Kind::Ellipse => {
            let half = mark.width / 2.0;
            pen.ellipse([left + half, bottom + half, right - half, top - half]);
            pen.word("h");
            pen.word(end);
        }
        Kind::Line | Kind::Arrow => {
            let line = mark.line.unwrap_or_default();
            pen.word("1 J 1 j");
            pen.polyline(&line);
            pen.word("S");
            if mark.kind == Kind::Arrow {
                pen.polyline(&arrow_head(line, mark.width));
                pen.word("S");
            }
        }
        Kind::TextBox => {
            pen.word("BT");
            pen.font(font_of(mark), mark.font_size);
            for (at, line) in (0u32..).zip(&mark.lines) {
                pen.words([PADDING, baseline(mark, height, at)], line)?;
            }
            pen.word("ET");
        }
        Kind::Stamp => {
            let half = mark.width / 2.0;
            let inner = [half, half, width - mark.width, height - mark.width];
            pen.put(&inner, "re S");
            pen.word("BT");
            pen.font("/HeBo", mark.font_size);
            let x = (width - mark.text_width) / 2.0;
            // The middle of capital letters, which are 0.72 high.
            let y = (height - 0.72 * mark.font_size) / 2.0;
            for line in &mark.lines {
                pen.words([x, y], line)?;
            }
            pen.word("ET");
        }
        Kind::Note => pen.note(width, height, color),
        Kind::Other | Kind::Hidden => {}
    }
    Ok(Drawing {
        content: pen.0,
        space: if is_upright {
            [0.0, 0.0, width, height]
        } else {
            mark.rect
        },
        turns: if is_upright { turns } else { 0 },
        is_marker: mark.kind == Kind::Highlight,
    })
}

/// Where a line of a text box stands, from its lower edge.
fn baseline(mark: &Mark, height: f64, line: u32) -> f64 {
    let first = height - PADDING - BASELINE * mark.font_size;
    first - f64::from(line) * LINE_HEIGHT * mark.font_size
}

/// The name of a font of the file in a drawing.
pub(super) const OWN_FONT: &str = "/Own";

/// Draws a text box with words in the font [`OWN_FONT`]. `write` gives the bytes of a letter.
pub(super) fn draw_own(
    mark: &Mark,
    OwnWords { lines }: &OwnWords,
    write: impl Fn(u32) -> Option<Vec<u8>>,
) -> Result<Drawing, NoSuchSign> {
    let empty = Mark {
        lines: Vec::new(),
        ..mark.clone()
    };
    let mut drawing = draw(&empty, mark.turns)?;
    let height = drawing.space[3];
    let mut pen = Pen::default();
    pen.color(color_parts(&mark.color).unwrap_or_default());
    pen.word("BT");
    pen.font(OWN_FONT, mark.font_size);
    for (at, line) in (0u32..).zip(lines) {
        let place = [1.0, 0.0, 0.0, 1.0, PADDING, baseline(mark, height, at)];
        pen.put(&place, "Tm");
        pen.0.push('[');
        for number in line {
            if let Ok(code) = u32::try_from(*number) {
                pen.0.push('<');
                for byte in write(code).ok_or(NoSuchSign)? {
                    let _ = write!(pen.0, "{byte:02x}");
                }
                pen.0.push('>');
            } else {
                let _ = write!(pen.0, "{number}");
            }
        }
        pen.word("] TJ");
    }
    pen.word("ET");
    drawing.content = pen.0;
    Ok(drawing)
}

/// The three points of the head of an arrow, with its tip in the middle.
fn arrow_head([x1, y1, x2, y2]: [f64; 4], width: f64) -> [f64; 6] {
    let angle = (y2 - y1).atan2(x2 - x1);
    let length = HEAD * width.max(1.0);
    let side = |turn: f64| {
        let direction = angle + turn;
        (x2 - length * direction.cos(), y2 - length * direction.sin())
    };
    let ((ax, ay), (bx, by)) = (side(0.5), side(-0.5));
    [ax, ay, x2, y2, bx, by]
}

/// Writes PDF content.
#[derive(Default)]
pub(super) struct Pen(pub(super) String);

impl Pen {
    /// Writes numbers and an operator.
    pub(super) fn put(&mut self, numbers: &[f64], operator: &str) {
        for number in numbers {
            // Writing to a string cannot fail.
            let _ = write!(self.0, "{number:.3} ");
        }
        self.word(operator);
    }

    pub(super) fn font(&mut self, name: &str, size: f64) {
        self.0.push_str(name);
        self.0.push(' ');
        self.put(&[size], "Tf");
    }

    pub(super) fn word(&mut self, word: &str) {
        self.0.push_str(word);
        self.0.push('\n');
    }

    /// The same colour for lines and surfaces.
    pub(super) fn color(&mut self, color: [f64; 3]) {
        self.put(&color, "RG");
        self.put(&color, "rg");
    }

    pub(super) fn polyline(&mut self, points: &[f64]) {
        for (index, point) in points.chunks_exact(2).enumerate() {
            self.put(point, if index == 0 { "m" } else { "l" });
        }
    }

    fn polygon(&mut self, points: &[(f64, f64)], end: &str) {
        let points: Vec<_> = points.iter().flat_map(|(x, y)| [*x, *y]).collect();
        self.polyline(&points);
        self.word("h");
        self.word(end);
    }

    pub(super) fn ellipse(&mut self, [left, bottom, right, top]: Rect) {
        // Four curves that differ from a circle by less than 0.03 %.
        const ROUND: f64 = 0.552_284_75;
        let (x, y) = ((left + right) / 2.0, (bottom + top) / 2.0);
        let (dx, dy) = ((right - left) / 2.0 * ROUND, (top - bottom) / 2.0 * ROUND);
        self.put(&[right, y], "m");
        self.put(&[right, y + dy, x + dx, top, x, top], "c");
        self.put(&[x - dx, top, left, y + dy, left, y], "c");
        self.put(&[left, y - dy, x - dx, bottom, x, bottom], "c");
        self.put(&[x + dx, bottom, right, y - dy, right, y], "c");
    }

    /// Writes words from a point on. Only the signs of Windows' Western alphabet are in the fonts
    /// that every PDF program has.
    pub(super) fn words(&mut self, [x, y]: [f64; 2], words: &str) -> Result<(), NoSuchSign> {
        self.put(&[1.0, 0.0, 0.0, 1.0, x, y], "Tm");
        self.letters(words)
    }

    /// Writes a matrix. A small error in it would be large at the end of a long line.
    fn matrix(&mut self, matrix: [f64; 6], operator: &str) {
        for number in matrix {
            let _ = write!(self.0, "{number:.6} ");
        }
        self.word(operator);
    }

    fn letters(&mut self, words: &str) -> Result<(), NoSuchSign> {
        self.0.push('<');
        for sign in words.chars() {
            let _ = write!(self.0, "{:02x}", western(sign).ok_or(NoSuchSign)?);
        }
        self.word("> Tj");
        Ok(())
    }

    /// A sheet with a folded corner and two lines.
    fn note(&mut self, width: f64, height: f64, color: [f64; 3]) {
        let at = |x: f64, y: f64| (x * width, y * height);
        let edge = color.map(|part| part * 0.45);
        self.put(&edge, "RG");
        self.put(&[0.05 * width], "w");
        self.word("1 j");
        let sheet = [
            at(0.08, 0.08),
            at(0.08, 0.92),
            at(0.92, 0.92),
            at(0.92, 0.36),
            at(0.64, 0.08),
        ];
        self.polygon(&sheet, "B");
        for line in [
            [at(0.92, 0.36), at(0.64, 0.36)],
            [at(0.64, 0.36), at(0.64, 0.08)],
            [at(0.26, 0.7), at(0.74, 0.7)],
            [at(0.26, 0.5), at(0.6, 0.5)],
        ] {
            self.polyline(&[line[0].0, line[0].1, line[1].0, line[1].1]);
            self.word("S");
        }
    }
}

/// Gives the number of a sign in the Western alphabet of Windows, which PDF calls WinAnsi. In step
/// with `isWestern` in `src/services/marks/text.js`.
fn western(sign: char) -> Option<u8> {
    const EXTRA: [(char, u8); 27] = [
        ('€', 0x80),
        ('‚', 0x82),
        ('ƒ', 0x83),
        ('„', 0x84),
        ('…', 0x85),
        ('†', 0x86),
        ('‡', 0x87),
        ('ˆ', 0x88),
        ('‰', 0x89),
        ('Š', 0x8a),
        ('‹', 0x8b),
        ('Œ', 0x8c),
        ('Ž', 0x8e),
        ('‘', 0x91),
        ('’', 0x92),
        ('“', 0x93),
        ('”', 0x94),
        ('•', 0x95),
        ('–', 0x96),
        ('—', 0x97),
        ('˜', 0x98),
        ('™', 0x99),
        ('š', 0x9a),
        ('›', 0x9b),
        ('œ', 0x9c),
        ('ž', 0x9e),
        ('Ÿ', 0x9f),
    ];
    match sign {
        ' '..='~' | '\u{a0}'..='ÿ' => u8::try_from(u32::from(sign)).ok(),
        _ => EXTRA
            .iter()
            .find(|(known, _)| *known == sign)
            .map(|(_, number)| *number),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn knows_the_western_alphabet_and_no_other() {
        assert_eq!(western('A'), Some(0x41));
        assert_eq!(western('é'), Some(0xe9));
        assert_eq!(western('€'), Some(0x80));
        for sign in ['ক', '中', '\n', '\u{81}'] {
            assert_eq!(western(sign), None);
        }
    }
}
