//! How wide and high the letters of a font are, so that it is known which ones are in an area.

use std::collections::HashMap;
use std::ops::Range;

use qpdf::{
    QPdfArray, QPdfDictionary, QPdfObject, QPdfObjectLike, QPdfObjectType, QPdfScalar, QPdfStream,
    StreamDecodeLevel,
};

use super::super::reading::{array, dictionary, list, name, numbers};
use super::content::{Item, Reader};
use super::widths;

/// Bottom and top of letters when the font does not say it, for each unit of the size.
const USUAL: [f64; 2] = [-0.22, 0.9];

/// A letter in a text.
#[derive(Debug, Clone, PartialEq)]
pub(super) struct Letter {
    /// Where its number is in the text.
    pub place: Range<usize>,
    /// How far the next letter is, for each unit of the size.
    pub width: f64,
    /// Whether the space between words is added.
    pub is_space: bool,
}

/// What must be known about a font.
#[derive(Debug, Clone)]
pub(in super::super) struct Letters {
    kind: Kind,
    /// Bottom and top, for each unit of the size.
    pub reach: [f64; 2],
}

#[derive(Debug, Clone)]
enum Kind {
    /// One byte for each letter.
    Simple(Box<[f64; 256]>),
    /// Fonts with many letters, which have numbers of their own.
    Many {
        codes: Codes,
        widths: HashMap<u32, f64>,
        other: f64,
    },
}

/// How the bytes of a text become the numbers of letters.
#[derive(Debug, Clone, Default)]
struct Codes {
    /// The numbers that exist: how many bytes they have, the first and the last one.
    spaces: Vec<(usize, u32, u32)>,
    /// The first and last code of each part, how many bytes they have, and the letter of the first.
    parts: Vec<(usize, u32, u32, u32)>,
    /// Whether the code is the number of the letter.
    is_same: bool,
}

impl Letters {
    /// Reads a font. Gives nothing for the few kinds whose letters cannot be placed here: those that
    /// are written from top to bottom, those with a list of codes that is not in the file, and those
    /// that do not say how wide they are.
    pub fn of(font: &QPdfDictionary) -> Option<Self> {
        match name(font, "/Subtype").as_str() {
            "/Type0" => Self::many(font),
            "/Type3" => Self::drawn(font),
            _ => Self::simple(font),
        }
    }

    fn simple(font: &QPdfDictionary) -> Option<Self> {
        let about = dictionary(font, "/FontDescriptor");
        let missing = about
            .as_ref()
            .and_then(|about| number(about, "/MissingWidth"));
        let widths = match array(font, "/Widths") {
            Some(widths) => listed(font, &widths, missing.unwrap_or_default(), 0.001),
            None => widths::standard(font)?,
        };
        Some(Self {
            kind: Kind::Simple(Box::new(widths)),
            reach: about.map_or(USUAL, |about| reach(&about)),
        })
    }

    /// A font whose letters are little pages.
    fn drawn(font: &QPdfDictionary) -> Option<Self> {
        let matrix = numbers(font, "/FontMatrix");
        let [across, _, _, up, ..] = matrix[..] else {
            return None;
        };
        let space = numbers(font, "/FontBBox");
        let [_, bottom, _, top] = space[..] else {
            return None;
        };
        let (bottom, top) = (bottom * up, top * up);
        if bottom == top {
            return None;
        }
        Some(Self {
            kind: Kind::Simple(Box::new(listed(
                font,
                &array(font, "/Widths")?,
                0.0,
                across,
            ))),
            reach: [bottom.min(top), bottom.max(top)],
        })
    }

    fn many(font: &QPdfDictionary) -> Option<Self> {
        let inner = array(font, "/DescendantFonts")?.get(0)?;
        if inner.get_type() != QPdfObjectType::Dictionary {
            return None;
        }
        let inner = QPdfDictionary::from(inner);
        let other = number(&inner, "/DW").unwrap_or(1000.0) / 1000.0;
        let mut widths = HashMap::new();
        if let Some(all) = array(&inner, "/W") {
            let mut at = 0;
            let value = |at: usize| all.get(at).filter(is_number).map(QPdfScalar::from);
            while let Some(first) = value(at).map(|first| first.as_u32()) {
                let next = all.get(at + 1)?;
                if next.get_type() == QPdfObjectType::Array {
                    for (code, width) in (first..).zip(list(&QPdfArray::from(next))) {
                        widths.insert(code, width / 1000.0);
                    }
                    at += 2;
                } else {
                    let last = value(at + 1)?.as_u32().min(0xffff);
                    let width = value(at + 2)?.as_f64() / 1000.0;
                    widths.extend((first..=last).map(|code| (code, width)));
                    at += 3;
                }
            }
        }
        Some(Self {
            kind: Kind::Many {
                codes: Codes::of(&font.get("/Encoding")?)?,
                widths,
                other,
            },
            reach: dictionary(&inner, "/FontDescriptor").map_or(USUAL, |about| reach(&about)),
        })
    }

    /// Writes the code of a letter as the texts of this font have it, when it can be in one.
    pub fn write(&self, code: u32) -> Option<Vec<u8>> {
        let Kind::Many { codes, .. } = &self.kind else {
            return u8::try_from(code).ok().map(|code| vec![code]);
        };
        (1..=4).find_map(|length| {
            let bytes = &code.to_be_bytes()[4 - length..];
            (codes.next(bytes) == (length, code)).then(|| bytes.to_vec())
        })
    }

    /// Takes a text apart.
    pub(super) fn split(&self, text: &[u8]) -> Vec<Letter> {
        match &self.kind {
            Kind::Simple(widths) => (0..)
                .zip(text)
                .map(|(at, code)| Letter {
                    place: at..at + 1,
                    width: widths[usize::from(*code)],
                    is_space: *code == b' ',
                })
                .collect(),
            Kind::Many {
                codes,
                widths,
                other,
            } => {
                let mut letters = Vec::new();
                let mut at = 0;
                while at < text.len() {
                    let (length, code) = codes.next(&text[at..]);
                    let letter = codes.letter(length, code);
                    letters.push(Letter {
                        place: at..at + length,
                        width: widths.get(&letter).copied().unwrap_or(*other),
                        is_space: length == 1 && code == 32,
                    });
                    at += length;
                }
                letters
            }
        }
    }
}

impl Codes {
    fn of(encoding: &QPdfObject) -> Option<Self> {
        if encoding.get_type() == QPdfObjectType::Name {
            return (encoding.as_name() == "/Identity-H").then(|| Self {
                spaces: vec![(2, 0, 0xffff)],
                parts: Vec::new(),
                is_same: true,
            });
        }
        if encoding.get_type() != QPdfObjectType::Stream {
            return None;
        }
        let stream = QPdfStream::from(encoding.clone());
        let about = stream.get_dictionary();
        if about.has("/UseCMap") || number(&about, "/WMode").is_some_and(|mode| mode != 0.0) {
            return None;
        }
        let data = stream.get_data(StreamDecodeLevel::Generalized).ok()?;
        if data.is_empty() {
            return None;
        }
        Self::read(data.as_ref())
    }

    /// Reads a list of codes, which is written like the content of a page.
    fn read(data: &[u8]) -> Option<Self> {
        let mut codes = Self::default();
        let mut reader = Reader::new(data);
        while let Some(step) = reader.next().ok()? {
            match step.operator {
                b"endcodespacerange" => {
                    for pair in step.items.chunks_exact(2) {
                        let (length, first) = code_of(&pair[0])?;
                        codes.spaces.push((length, first, code_of(&pair[1])?.1));
                    }
                }
                b"endcidrange" => {
                    for part in step.items.chunks_exact(3) {
                        let (length, first) = code_of(&part[0])?;
                        let last = code_of(&part[1])?.1;
                        let letter = part[2].number()? as u32;
                        codes.parts.push((length, first, last, letter));
                    }
                }
                b"endcidchar" => {
                    for part in step.items.chunks_exact(2) {
                        let (length, code) = code_of(&part[0])?;
                        let letter = part[1].number()? as u32;
                        codes.parts.push((length, code, code, letter));
                    }
                }
                b"usecmap" => return None,
                b"def"
                    if step.items.first().and_then(Item::name) == Some("/WMode")
                        && step.items.get(1).and_then(Item::number) != Some(0.0) =>
                {
                    return None;
                }
                _ => {}
            }
        }
        (!codes.spaces.is_empty()).then_some(codes)
    }

    fn next(&self, text: &[u8]) -> (usize, u32) {
        let shortest = self.spaces.iter().map(|space| space.0).min().unwrap_or(1);
        let mut code = 0;
        for (length, byte) in (1..=4).zip(text) {
            code = code << 8 | u32::from(*byte);
            let exists = self.spaces.iter().any(|(size, first, last)| {
                // Every byte has its own limits.
                *size == length
                    && (0..*size).all(|at| {
                        let byte = |code: u32| code >> (8 * at) & 0xff;
                        (byte(*first)..=byte(*last)).contains(&byte(code))
                    })
            });
            if exists {
                return (length, code);
            }
        }
        (shortest.clamp(1, text.len().max(1)), 0)
    }

    fn letter(&self, length: usize, code: u32) -> u32 {
        if self.is_same {
            return code;
        }
        let part = self
            .parts
            .iter()
            .find(|(size, first, last, _)| *size == length && (*first..=*last).contains(&code));
        part.map_or(0, |(_, first, _, letter)| {
            letter.saturating_add(code - first)
        })
    }
}

fn code_of(item: &Item) -> Option<(usize, u32)> {
    let Item::Text(bytes) = item else {
        return None;
    };
    let code = bytes
        .iter()
        .fold(0, |code: u32, byte| code << 8 | u32::from(*byte));
    (1..=4)
        .contains(&bytes.len())
        .then_some((bytes.len(), code))
}

fn listed(font: &QPdfDictionary, widths: &QPdfArray, missing: f64, unit: f64) -> [f64; 256] {
    let mut all = [missing * unit; 256];
    let first = number(font, "/FirstChar").unwrap_or_default().max(0.0) as usize;
    for (at, width) in widths.iter().enumerate() {
        if let Some(place) = all.get_mut(first + at)
            && is_number(&width)
        {
            *place = QPdfScalar::from(width).as_f64() * unit;
        }
    }
    all
}

fn is_number(value: &QPdfObject) -> bool {
    matches!(
        value.get_type(),
        QPdfObjectType::Integer | QPdfObjectType::Real
    )
}

pub(super) fn number(from: &QPdfDictionary, key: &str) -> Option<f64> {
    let value = from.get(key).filter(is_number)?;
    Some(QPdfScalar::from(value).as_f64())
}

/// Fonts often say something here that cannot be true.
fn reach(about: &QPdfDictionary) -> [f64; 2] {
    let bottom = number(about, "/Descent").map(|bottom| -bottom.abs() / 1000.0);
    let top = number(about, "/Ascent").map(|top| top / 1000.0);
    [
        bottom
            .filter(|bottom| (-0.6..=-0.1).contains(bottom))
            .unwrap_or(USUAL[0]),
        top.filter(|top| (0.6..=1.3).contains(top))
            .unwrap_or(USUAL[1]),
    ]
}

#[cfg(test)]
#[allow(clippy::unwrap_used)]
mod tests {
    use super::*;

    #[test]
    fn it_reads_a_list_of_codes() {
        let codes = Codes::read(
            b"/CIDInit /ProcSet findresource begin 12 dict begin begincmap /WMode 0 def
            2 begincodespacerange <00> <7F> <8140> <9FFC> endcodespacerange
            1 begincidrange <20> <7e> 1 endcidrange 1 begincidchar <8145> 700 endcidchar endcmap",
        )
        .unwrap();
        assert_eq!(codes.next(b"A."), (1, 0x41));
        assert_eq!(codes.letter(1, 0x41), 34);
        assert_eq!(codes.next(b"\x81\x45A"), (2, 0x8145));
        assert_eq!(codes.letter(2, 0x8145), 700);
        let letters = Letters {
            kind: Kind::Many {
                codes: codes.clone(),
                widths: HashMap::new(),
                other: 1.0,
            },
            reach: USUAL,
        };
        assert_eq!(letters.write(0x41), Some(b"A".to_vec()));
        assert_eq!(letters.write(0x8145), Some(b"\x81\x45".to_vec()));
        assert_eq!(letters.write(0xff), None);
        // Not a code, so it is skipped.
        assert_eq!(codes.next(b"\xff"), (1, 0));
        assert!(
            Codes::read(b"/WMode 1 def 1 begincodespacerange <00> <ff> endcodespacerange")
                .is_none()
        );
    }
}
