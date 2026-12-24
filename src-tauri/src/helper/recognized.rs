//! Puts recognized text on pages. It cannot be seen: the picture of the scan stays as it is, and the
//! words lie over it, so that they can be found, selected and copied.

use qpdf::{QPdf, QPdfDictionary, QPdfObjectLike};
use serde::{Deserialize, Serialize};

use super::Failure;
use super::appearance::Pen;
use super::objects::{append, free_name, own_list};
use super::pages;
use super::writing::wrong;

/// The most lines in a document.
const MOST_LINES: usize = 2_000_000;
/// The longest word, in bytes.
const LONGEST_WORD: usize = 4_000;
/// The largest number for a place.
const FARTHEST: f64 = 1_000_000.0;
/// How much of the height of a line is below its letters.
const BELOW: f64 = 0.2;
/// The font has one empty sign. It comes with Tesseract, which uses it for the same.
const FONT: &[u8] = include_bytes!("../../assets/no-glyphs.ttf");
/// How wide the sign is, for each unit of the size.
const SIGN_WIDTH: f64 = 0.5;

/// A word on a line.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Word {
    /// The word.
    pub text: String,
    /// Where it begins, from 0 for the start of the line to 1 for its end.
    pub from: f64,
    /// Where it ends.
    pub to: f64,
}

/// A line of words, in the units of the page.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Line {
    /// The beginning of its lower edge, as it is read.
    pub start: [f64; 2],
    /// The end of its lower edge.
    pub end: [f64; 2],
    /// How high it is.
    pub height: f64,
    /// Its words in order.
    pub words: Vec<Word>,
}

/// The text of a page.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PageText {
    /// The page of the new version, from 1.
    pub page: u32,
    /// Its lines in the order in which they are read.
    pub lines: Vec<Line>,
}

/// Puts the text on the pages.
pub(super) fn add(pdf: &QPdf, texts: &[PageText]) -> Result<(), Failure> {
    if texts.iter().map(|text| text.lines.len()).sum::<usize>() > MOST_LINES {
        return Err(wrong("there is too much text"));
    }
    let all = pages::all(pdf)?;
    let mut font = None;
    for PageText { page, lines } in texts {
        let page = page.checked_sub(1).and_then(|at| all.get(at as usize));
        let page = page.ok_or_else(|| wrong("the page is not in the file"))?;
        if lines.is_empty() {
            continue;
        }
        let font = font.get_or_insert_with(|| make_font(pdf));
        let fonts = own_list(pdf, page, "/Font");
        let name = free_name(&fonts);
        fonts.set(&name, &*font);
        let mut pen = Pen(format!("\nq\nBT\n{name} 1 Tf 3 Tr\n"));
        for line in lines {
            write(&mut pen, line)?;
        }
        pen.0 += "ET\nQ\n";
        append(pdf, page, &pdf.new_stream(pen.0));
    }
    Ok(())
}

/// Writes one line, with a space between two words that is as wide as the gap.
fn write(pen: &mut Pen, line: &Line) -> Result<(), Failure> {
    let ([x1, y1], [x2, y2]) = (line.start, line.end);
    let numbers = [x1, y1, x2, y2, line.height];
    // Also false for something that is not a number.
    if !numbers.iter().all(|number| number.abs() <= FARTHEST) || line.height <= 0.0 {
        return Err(wrong("the line is nowhere"));
    }
    let (along, up) = ([x2 - x1, y2 - y1], line.height);
    let length = along[0].hypot(along[1]);
    if length <= 0.0 {
        return Err(wrong("the line has no length"));
    }
    let [right, rise] = along.map(|part| part / length);
    let mut put = |text: &str, from: f64, to: f64| {
        let units: Vec<u16> = text.encode_utf16().collect();
        // Every sign is half as wide as high, so the words are stretched to their width.
        let wide = (to - from) * length / (units.len() as f64 * SIGN_WIDTH);
        pen.put(
            &[
                right * wide,
                rise * wide,
                -rise * up,
                right * up,
                x1 + along[0] * from - rise * up * BELOW,
                y1 + along[1] * from + right * up * BELOW,
            ],
            "Tm",
        );
        let signs: String = units.iter().map(|unit| format!("{unit:04x}")).collect();
        pen.word(&format!("<{signs}> Tj"));
    };
    let mut before: Option<f64> = None;
    for Word { text, from, to } in &line.words {
        let place = -0.01..=1.01;
        if text.is_empty() || text.len() > LONGEST_WORD || text.contains(char::is_control) {
            return Err(wrong("this is not a word"));
        }
        if !place.contains(from) || !place.contains(to) || to <= from {
            return Err(wrong("the word is not on its line"));
        }
        if let Some(end) = before {
            // Two boxes can touch each other, but the words are still two.
            let narrow = (up / length) * 0.05;
            put(" ", end, from.max(end + narrow));
        }
        put(text, *from, *to);
        before = Some(*to);
    }
    Ok(())
}

/// Makes the font, whose signs are the numbers of the letters in UTF-16. All programs can read text
/// of every language that way.
fn make_font(pdf: &QPdf) -> QPdfDictionary {
    let name = "/GlyphLessFont";
    let file = pdf.new_stream(FONT);
    file.get_dictionary()
        .set("/Length1", pdf.new_integer(FONT.len() as i64));
    let look = pdf.new_dictionary();
    look.set("/Type", pdf.new_name("/FontDescriptor"));
    look.set("/FontName", pdf.new_name(name));
    look.set("/FontFile2", &file);
    look.set(
        "/FontBBox",
        pdf.new_array_from([0, -200, 500, 800].map(|it| pdf.new_integer(it).into())),
    );
    for (key, value) in [
        ("/Ascent", 800),
        ("/CapHeight", 800),
        ("/Descent", -200),
        // Letters of one width, and others than those of the Western alphabet.
        ("/Flags", 5),
        ("/ItalicAngle", 0),
        ("/StemV", 80),
    ] {
        look.set(key, pdf.new_integer(value));
    }
    let system = pdf.new_dictionary();
    system.set("/Registry", pdf.new_string("Adobe"));
    system.set("/Ordering", pdf.new_string("Identity"));
    system.set("/Supplement", pdf.new_integer(0));
    let signs = pdf.new_dictionary();
    signs.set("/Type", pdf.new_name("/Font"));
    signs.set("/Subtype", pdf.new_name("/CIDFontType2"));
    signs.set("/BaseFont", pdf.new_name(name));
    signs.set("/CIDSystemInfo", &system);
    signs.set("/FontDescriptor", look.into_indirect());
    signs.set("/DW", pdf.new_integer((SIGN_WIDTH * 1000.0) as i64));
    // Every letter has the one sign of the font.
    signs.set("/CIDToGIDMap", pdf.new_stream([0, 1].repeat(0x1_0000)));
    let font = pdf.new_dictionary();
    font.set("/Type", pdf.new_name("/Font"));
    font.set("/Subtype", pdf.new_name("/Type0"));
    font.set("/BaseFont", pdf.new_name(name));
    font.set("/Encoding", pdf.new_name("/Identity-H"));
    font.set(
        "/DescendantFonts",
        pdf.new_array_from([signs.into_indirect()]),
    );
    font.set("/ToUnicode", pdf.new_stream(TO_UNICODE));
    font.into_indirect().into()
}

/// Says that the number of each sign is its letter.
const TO_UNICODE: &str = "/CIDInit /ProcSet findresource begin
12 dict begin
begincmap
/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def
/CMapName /Adobe-Identity-UCS def
/CMapType 2 def
1 begincodespacerange
<0000> <FFFF>
endcodespacerange
1 beginbfrange
<0000> <FFFF> <0000>
endbfrange
endcmap
CMapName currentdict /CMap defineresource pop
end
end
";
