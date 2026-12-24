//! Makes the picture of a page easy to read for Tesseract. That looks for one level between ink and
//! paper on the whole page, so a shadow of the scanner or grainy paper could cost it all text.

/// The longest side in pixels.
const LONGEST_SIDE: u32 = 12_000;
/// The side of the squares, at 300 dots per inch, in which the level of the paper is looked for.
const SQUARE: usize = 16;
/// How many squares around one can say how bright the paper is there. Bold headings are not as wide.
const REACH: usize = 3;
/// Paper is never taken to be darker than this. Dark areas, such as photos, stay dark.
const DARKEST_PAPER: u8 = 96;

/// A picture in shades of grey.
#[derive(Debug, Clone)]
pub struct Picture {
    width: usize,
    height: usize,
    dpi: u32,
    pixels: Vec<u8>,
}

impl Picture {
    /// Takes the pixels, one byte each from the upper left corner, with their number for each inch.
    /// Gives nothing when they cannot be a picture.
    pub fn new(width: u32, height: u32, dpi: u32, pixels: Vec<u8>) -> Option<Self> {
        let sides = 1..=LONGEST_SIDE;
        let is_right =
            sides.contains(&width) && sides.contains(&height) && (30..=1200).contains(&dpi);
        let (width, height) = (width as usize, height as usize);
        (is_right && pixels.len() == width * height).then_some(Self {
            width,
            height,
            dpi,
            pixels,
        })
    }

    /// Pixels for each inch.
    pub(super) fn dpi(&self) -> u32 {
        self.dpi
    }

    /// Gives a BMP file of it without grain and with even paper.
    pub(super) fn cleaned(&self) -> Vec<u8> {
        // Twice is about one pixel wide, which takes the grain away and leaves the letters.
        let soft = self.soften(&self.pixels);
        let mut pixels = self.soften(&soft);
        self.even_out(&mut pixels);
        self.to_bmp(&pixels)
    }

    /// Mixes every pixel with those around it.
    fn soften(&self, from: &[u8]) -> Vec<u8> {
        let mix =
            |a: u8, b: u8, c: u8| ((u16::from(a) + 2 * u16::from(b) + u16::from(c) + 2) / 4) as u8;
        let mut across = Vec::with_capacity(from.len());
        for row in from.chunks_exact(self.width) {
            let last = row.len() - 1;
            across.extend(
                (0..row.len())
                    .map(|x| mix(row[x.saturating_sub(1)], row[x], row[(x + 1).min(last)])),
            );
        }
        let mut both = Vec::with_capacity(from.len());
        for y in 0..self.height {
            let row = |y: usize| &across[y * self.width..(y + 1) * self.width];
            let (above, here, below) = (
                row(y.saturating_sub(1)),
                row(y),
                row((y + 1).min(self.height - 1)),
            );
            both.extend((0..self.width).map(|x| mix(above[x], here[x], below[x])));
        }
        both
    }

    /// Makes the paper white everywhere.
    fn even_out(&self, pixels: &mut [u8]) {
        let side = (SQUARE * self.dpi as usize / 300).max(4);
        let (columns, rows) = (self.width.div_ceil(side), self.height.div_ceil(side));
        // The mean of each square, so that single bright grains do not count.
        let mut sums = vec![(0_u32, 0_u32); columns * rows];
        for (y, row) in pixels.chunks_exact(self.width).enumerate() {
            for (x, part) in row.chunks(side).enumerate() {
                let (sum, count) = &mut sums[y / side * columns + x];
                *sum += part.iter().map(|pixel| u32::from(*pixel)).sum::<u32>();
                *count += part.len() as u32;
            }
        }
        let means: Vec<u8> = sums
            .iter()
            .map(|(sum, count)| (sum / count) as u8)
            .collect();
        // Text is darker than the paper around it, so the brightest square nearby is paper.
        let around = |at: usize, end: usize| at.saturating_sub(REACH)..(at + REACH + 1).min(end);
        let brightest = |x: usize, y: usize| {
            let squares = around(y, rows).flat_map(|y| around(x, columns).map(move |x| (x, y)));
            let found = squares.map(|(x, y)| means[y * columns + x]).max();
            found.unwrap_or(u8::MAX).max(DARKEST_PAPER)
        };
        let paper: Vec<f32> = (0..rows)
            .flat_map(|y| (0..columns).map(move |x| (x, y)))
            .map(|(x, y)| f32::from(brightest(x, y)))
            .collect();
        // Between the middles of the squares it changes slowly, so no edges come into being.
        let place = |at: usize, end: usize| {
            let at = ((at as f32 + 0.5) / side as f32 - 0.5).max(0.0);
            let first = (at as usize).min(end - 1);
            (first, (first + 1).min(end - 1), at - first as f32)
        };
        let across: Vec<_> = (0..self.width).map(|x| place(x, columns)).collect();
        for (y, row) in pixels.chunks_exact_mut(self.width).enumerate() {
            let (above, below, down) = place(y, rows);
            let levels: Vec<f32> = (0..columns)
                .map(|x| {
                    let (a, b) = (paper[above * columns + x], paper[below * columns + x]);
                    a + (b - a) * down
                })
                .collect();
            for (pixel, (left, right, part)) in row.iter_mut().zip(&across) {
                let level = levels[*left] + (levels[*right] - levels[*left]) * part.min(1.0);
                *pixel = (f32::from(*pixel) * 255.0 / level).min(255.0) as u8;
            }
        }
    }

    /// Writes the simplest kind of file that Tesseract reads without help and without a file on the
    /// disk: rows from the bottom up, each filled to a multiple of four bytes.
    fn to_bmp(&self, pixels: &[u8]) -> Vec<u8> {
        const COLORS: u32 = 256;
        const HEAD: u32 = 14 + 40 + COLORS * 4;
        let stride = self.width.next_multiple_of(4);
        let size = (stride * self.height) as u32;
        let per_meter = (f64::from(self.dpi) / 0.0254).round() as u32;
        let mut file = Vec::with_capacity((HEAD + size) as usize);
        file.extend(b"BM");
        for number in [
            HEAD + size,
            0,
            HEAD,
            40,
            self.width as u32,
            self.height as u32,
        ] {
            file.extend(number.to_le_bytes());
        }
        // One plane with 8 bits for each pixel.
        file.extend([1, 0, 8, 0]);
        for number in [0, size, per_meter, per_meter, COLORS, 0] {
            file.extend(number.to_le_bytes());
        }
        file.extend((0..=u8::MAX).flat_map(|shade| [shade, shade, shade, 0]));
        for row in pixels.chunks_exact(self.width).rev() {
            file.extend(row);
            file.resize(file.len() + stride - self.width, 0);
        }
        file
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn takes_only_what_can_be_a_picture() {
        assert!(Picture::new(2, 2, 300, vec![0; 4]).is_some());
        assert!(Picture::new(2, 2, 300, vec![0; 3]).is_none());
        assert!(Picture::new(0, 2, 300, vec![]).is_none());
        assert!(Picture::new(LONGEST_SIDE + 1, 1, 300, vec![0; 12_001]).is_none());
        assert!(Picture::new(2, 2, 0, vec![0; 4]).is_none());
    }

    #[test]
    fn makes_shaded_paper_even_and_keeps_the_ink() {
        // From dark grey on the left to nearly white, with a dark line across.
        let (width, height) = (400, 200);
        let pixels = (0..height)
            .flat_map(|y| {
                (0..width).map(move |x| {
                    if y == 100 || y == 101 {
                        20
                    } else {
                        120 + x / 4
                    }
                })
            })
            .map(|shade| shade as u8)
            .collect();
        let picture = Picture::new(width, height, 300, pixels).unwrap();
        let mut even = picture.pixels.clone();
        picture.even_out(&mut even);
        let at = |x: usize, y: usize| even[y * width as usize + x];
        for x in [5, 200, 395] {
            assert!(at(x, 30) > 225, "{}", at(x, 30));
            assert!(at(x, 100) < 60, "{}", at(x, 100));
        }
    }

    #[test]
    fn writes_a_file_with_the_first_row_last() {
        let picture = Picture::new(3, 2, 300, vec![1, 2, 3, 4, 5, 6]).unwrap();
        let file = picture.to_bmp(&picture.pixels);
        assert_eq!(file.len(), 14 + 40 + 1024 + 8);
        assert_eq!(&file[..2], b"BM");
        assert_eq!(&file[file.len() - 8..], [4, 5, 6, 0, 1, 2, 3, 0]);
    }
}
