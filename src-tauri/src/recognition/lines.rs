//! Reads the table that Tesseract gives, and puts the words on straight lines.

use serde::Serialize;

/// A word on a line.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Word {
    /// The word.
    pub text: String,
    /// Where it begins, from 0 for the start of the line to 1 for its end.
    pub from: f64,
    /// Where it ends.
    pub to: f64,
    /// How sure it is, from 0 to 100.
    pub confidence: f64,
}

/// A line of text on the picture. The places are pixels from the upper left corner.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Line {
    /// The left end of its lower edge.
    pub start: [f64; 2],
    /// The right end of its lower edge. A page that is a little skew has skew lines.
    pub end: [f64; 2],
    /// How high the letters are, with those that go below the line.
    pub height: f64,
    /// Whether a paragraph begins with it.
    pub is_first: bool,
    /// Its words.
    pub words: Vec<Word>,
}

/// A row of the table for a word.
struct Row<'a> {
    /// Block, paragraph and line.
    line: [&'a str; 3],
    left: f64,
    top: f64,
    width: f64,
    height: f64,
    confidence: f64,
    text: &'a str,
}

impl<'a> Row<'a> {
    fn read(row: &'a str) -> Option<Self> {
        let mut cells = row.splitn(12, '\t');
        let mut next = || cells.next();
        let (_level, _page) = (next()?, next()?);
        let line = [next()?, next()?, next()?];
        let _word = next()?;
        let mut number = || next()?.parse::<f64>().ok().filter(|it| it.is_finite());
        let (left, top, width, height) = (number()?, number()?, number()?, number()?);
        let confidence = number()?;
        Some(Self {
            line,
            left,
            top,
            width,
            height,
            confidence,
            text: next()?.trim(),
        })
    }

    fn is_word(&self) -> bool {
        !self.text.is_empty() && self.width > 0.0 && self.height > 0.0 && self.confidence >= 0.0
    }

    fn right(&self) -> f64 {
        self.left + self.width
    }

    /// The middle, across and down.
    fn middle(&self) -> [f64; 2] {
        [self.left + self.width / 2.0, self.top + self.height / 2.0]
    }
}

/// Reads the whole table. Gives nothing when it is none.
pub(super) fn read(table: &str) -> Option<Vec<Line>> {
    let mut rows = table.lines();
    if !rows.next()?.starts_with("level\tpage_num\t") {
        return None;
    }
    let rows: Option<Vec<Row>> = rows.filter(|row| !row.is_empty()).map(Row::read).collect();
    let words: Vec<Row> = rows?.into_iter().filter(Row::is_word).collect();
    let mut last = ["", ""];
    Some(
        words
            .chunk_by(|a, b| a.line == b.line)
            .map(|line| {
                let [block, paragraph, _] = line[0].line;
                let is_first = [block, paragraph] != last;
                last = [block, paragraph];
                join(line, is_first)
            })
            .collect(),
    )
}

/// Puts the words of a line on one straight line. Their boxes alone are not on one: a word with a "g"
/// goes further down than one without, and selecting would jump between them.
fn join(words: &[Row], is_first: bool) -> Line {
    let left = words.iter().map(|word| word.left).fold(f64::MAX, f64::min);
    let right = words.iter().map(Row::right).fold(f64::MIN, f64::max);
    let height = median(words.iter().map(|word| word.height).collect());
    let slope = slope(words);
    // How far the middle of each word is from the slope that begins at the left end.
    let middle = median(
        words
            .iter()
            .map(Row::middle)
            .map(|[x, y]| y - slope * (x - left))
            .collect(),
    );
    let bottom = middle + height / 2.0;
    let place = |x: f64| (x - left) / (right - left);
    Line {
        start: [left, bottom],
        end: [right, bottom + slope * (right - left)],
        height,
        is_first,
        words: words
            .iter()
            .map(|word| Word {
                text: word.text.to_owned(),
                from: place(word.left),
                to: place(word.right()),
                confidence: word.confidence.min(100.0),
            })
            .collect(),
    }
}

/// How much the line goes down on its way to the right, from the pairs of words that are not next to
/// each other. One box that is wrong does not change it.
fn slope(words: &[Row]) -> f64 {
    /// Steeper lines are not lines.
    const STEEPEST: f64 = 0.15;
    let half = words.len().div_ceil(2);
    if words.len() < 4 {
        return 0.0;
    }
    let slopes = words.iter().zip(&words[half..]).filter_map(|(a, b)| {
        let ([x1, y1], [x2, y2]) = (a.middle(), b.middle());
        (x2 - x1 > 1.0).then(|| (y2 - y1) / (x2 - x1))
    });
    let slopes: Vec<_> = slopes.collect();
    if slopes.is_empty() {
        return 0.0;
    }
    median(slopes).clamp(-STEEPEST, STEEPEST)
}

fn median(mut numbers: Vec<f64>) -> f64 {
    numbers.sort_by(f64::total_cmp);
    numbers.get(numbers.len() / 2).copied().unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    const HEAD: &str = "level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext\n";

    #[test]
    fn joins_words_to_lines_and_paragraphs() {
        let table = format!(
            "{HEAD}1\t1\t0\t0\t0\t0\t0\t0\t600\t800\t-1\t\r\n\
             5\t1\t1\t1\t1\t1\t100\t50\t40\t20\t96.5\tHello\r\n\
             5\t1\t1\t1\t1\t2\t150\t50\t50\t20\t80\tworld\r\n\
             5\t1\t1\t1\t1\t3\t210\t50\t50\t20\t95\t \r\n\
             5\t1\t1\t1\t2\t1\t100\t80\t50\t20\t70\tagain\r\n\
             5\t1\t1\t2\t1\t1\t100\t120\t50\t20\t70\tলেখা\r\n"
        );
        let lines = read(&table).unwrap();
        let firsts: Vec<_> = lines.iter().map(|line| line.is_first).collect();
        assert_eq!(firsts, [true, false, true]);
        let first = &lines[0];
        assert_eq!(
            (first.start, first.end, first.height),
            ([100.0, 70.0], [200.0, 70.0], 20.0)
        );
        assert_eq!(first.words.len(), 2);
        assert_eq!((first.words[1].from, first.words[1].to), (0.5, 1.0));
        assert_eq!(lines[2].words[0].text, "লেখা");
    }

    #[test]
    fn follows_a_skew_line_in_spite_of_one_wrong_box() {
        let rows: String = (0..8)
            .map(|at| {
                let height = if at == 3 { 60 } else { 20 };
                format!(
                    "5\t1\t1\t1\t1\t{at}\t{}\t{}\t80\t{height}\t90\tword\n",
                    at * 100,
                    at * 2
                )
            })
            .collect();
        let lines = read(&format!("{HEAD}{rows}")).unwrap();
        let line = &lines[0];
        assert_eq!(line.height, 20.0);
        assert!((line.end[1] - line.start[1] - 15.6).abs() < 1.0, "{line:?}");
        assert!((line.start[1] - 20.0).abs() < 2.0, "{line:?}");
    }

    #[test]
    fn a_page_without_text_has_no_lines() {
        assert_eq!(read(HEAD).unwrap(), []);
        assert!(read("Error").is_none());
        assert!(read(&format!("{HEAD}5\t1\tx")).is_none());
    }
}
