//! Finds the marks of a document and joins comments with their answers.

use std::collections::{HashMap, HashSet};

use qpdf::{
    QPdf, QPdfArray, QPdfDictionary, QPdfObject, QPdfObjectLike, QPdfObjectType, QPdfScalar,
};

use super::marks::{Font, Kind, Mark, OWN_ID, Rect, Reply, color_name};
use super::{Failure, Problem, Reading, Wider, describe, forms, pages, stamps};

/// Colour of marks that name none.
const NO_COLOR: &str = "#000000";
/// How deep answers to answers are followed; a damaged file can go in a circle.
pub(super) const DEEPEST: usize = 100;

/// Number and generation of an object.
pub(super) type ObjectId = (u32, u32);

/// One annotation in the file.
pub(super) struct Entry {
    pub id: String,
    pub object: ObjectId,
    /// As in [`Mark::object`].
    pub name: Option<String>,
    /// Page from 1.
    pub page: u32,
    /// As in [`Mark::turns`].
    pub turns: u32,
    pub subtype: String,
    pub dictionary: QPdfDictionary,
    /// The annotation it belongs to.
    pub parent: Option<ObjectId>,
}

impl Entry {
    /// Tells if it is a comment to another one and no mark of its own.
    pub fn is_answer(&self) -> bool {
        self.parent.is_some()
    }
}

/// Lists all annotations. Gives every one an object of its own, so that others can point to it.
pub(super) fn entries(pdf: &QPdf) -> Result<Vec<Entry>, Failure> {
    let pages = pdf
        .get_pages()
        .map_err(|error| Failure::new(Problem::Unreadable, describe(&error)))?;
    let mut entries = Vec::new();
    let mut ids = HashSet::new();
    for (page, number) in pages.iter().zip(1..) {
        let Some(mut list) = array(page, "/Annots") else {
            continue;
        };
        let turns = turns_of(page);
        for index in 0..list.len() {
            let Some(mut item) = list.get(index) else {
                continue;
            };
            if item.get_type() != QPdfObjectType::Dictionary {
                continue;
            }
            let name_in_file = item.is_indirect().then(|| match item.get_generation() {
                0 => format!("{}R", item.get_id()),
                generation => format!("{}R{generation}", item.get_id()),
            });
            if !item.is_indirect() {
                item = item.into_indirect();
                list.set(index, &item);
            }
            let object = (item.get_id(), item.get_generation());
            let dictionary = QPdfDictionary::from(item);
            let own = text(&dictionary, "/NM");
            // Some programs use a name twice.
            let id = if own.is_empty() || !ids.insert(own.clone()) {
                format!("p{number}-{index}")
            } else {
                own
            };
            entries.push(Entry {
                id,
                object,
                name: name_in_file,
                page: number,
                turns,
                subtype: name(&dictionary, "/Subtype"),
                parent: dictionary
                    .get("/IRT")
                    .filter(|parent| parent.is_indirect() && name(&dictionary, "/RT") != "/Group")
                    .map(|parent| (parent.get_id(), parent.get_generation())),
                dictionary,
            });
        }
    }
    Ok(entries)
}

/// How often a page is turned to the right by a quarter.
pub(super) fn turns_of(page: &QPdfDictionary) -> u32 {
    inherited(page, "/Rotate").map_or(0, |angle| {
        let angle = QPdfScalar::from(angle).as_i64();
        u32::try_from((angle / 90).rem_euclid(4)).unwrap_or_default()
    })
}

/// Finds something of a page that it can leave to the groups of pages around it.
pub(super) fn inherited(page: &QPdfDictionary, key: &str) -> Option<QPdfObject> {
    let mut above: Option<QPdfDictionary> = None;
    for _ in 0..DEEPEST {
        let at = above.as_ref().unwrap_or(page);
        if let Some(value) = at.get(key) {
            return Some(value);
        }
        above = Some(dictionary(at, "/Parent")?);
    }
    None
}

/// Number and generation of an object in its file; zeros when it has none.
pub(super) fn id_of(object: &impl QPdfObjectLike) -> ObjectId {
    (object.get_id(), object.get_generation())
}

/// Lists the marks with their comments.
pub(super) fn read(pdf: &QPdf) -> Result<Reading, Failure> {
    let entries = entries(pdf)?;
    let by_object: HashMap<_, _> = entries.iter().map(|entry| (entry.object, entry)).collect();
    // Answers to answers belong to the first comment.
    let root_of = |entry: &Entry| {
        let mut at = entry;
        for _ in 0..DEEPEST {
            match at.parent.and_then(|parent| by_object.get(&parent)) {
                Some(parent) => at = parent,
                None => return at.object,
            }
        }
        at.object
    };
    let mut answers: HashMap<ObjectId, Vec<&Entry>> = HashMap::new();
    for entry in entries.iter().filter(|entry| entry.is_answer()) {
        answers.entry(root_of(entry)).or_default().push(entry);
    }
    let marks = entries
        .iter()
        // An answer to something that is gone is shown as a mark of its own.
        .filter(|entry| !entry.is_answer() || root_of(entry) == entry.object)
        .filter(|entry| {
            // Links and fields are not comments, and a popup only shows the comment of its mark.
            !matches!(
                entry.subtype.as_str(),
                "" | "/Link" | "/Widget" | "/Popup" | "/PrinterMark" | "/TrapNet"
            )
        })
        .map(|entry| {
            let answers = answers.get(&entry.object).map_or(&[][..], Vec::as_slice);
            to_mark(entry, answers)
        })
        .collect();
    let mut wider = Vec::new();
    for (page, number) in pages::all(pdf)?.iter().zip(1..) {
        let whole = pages::whole(page);
        if whole != pages::shown(page) {
            let rect = whole;
            wider.push(Wider { page: number, rect });
        }
    }
    Ok(Reading {
        marks,
        stamps: stamps::read(pdf)?,
        wider,
        is_signed: is_signed(pdf),
        labels: forms::labels(&entries),
    })
}

fn to_mark(entry: &Entry, answers: &[&Entry]) -> Mark {
    let from = &entry.dictionary;
    let kind = kind_of(entry);
    let (states, comments): (Vec<&Entry>, Vec<&Entry>) = answers
        .iter()
        .partition(|answer| answer.dictionary.has("/State"));
    let mut replies: Vec<_> = comments
        .iter()
        .map(|answer| Reply {
            id: answer.id.clone(),
            author: text(&answer.dictionary, "/T"),
            created: created(&answer.dictionary),
            text: text(&answer.dictionary, "/Contents"),
        })
        .collect();
    // Keeps the order of the file for those without a time.
    replies.sort_by(|a, b| a.created.cmp(&b.created));
    // The last word on whether it is done; other models, such as "Marked", do not say that.
    let state = states
        .iter()
        .filter(|state| text(&state.dictionary, "/StateModel") == "Review")
        .max_by_key(|state| created(&state.dictionary))
        .map(|state| text(&state.dictionary, "/State"));
    let (text_color, font_size) = default_appearance(&text(from, "/DA"));
    let flags = from
        .get("/F")
        .map_or(0, |flags| QPdfScalar::from(flags).as_i64());
    const LOCKED: i64 = 1 << 6 | 1 << 7 | 1 << 9;
    Mark {
        id: entry.id.clone(),
        object: entry.name.clone(),
        page: entry.page,
        turns: entry.turns,
        kind,
        rect: rect(from),
        quads: numbers(from, "/QuadPoints")
            .chunks_exact(8)
            .filter_map(|quad| quad.try_into().ok())
            .collect(),
        strokes: array(from, "/InkList").map_or_else(Vec::new, |strokes| {
            let strokes = strokes
                .iter()
                .filter(|s| s.get_type() == QPdfObjectType::Array);
            strokes.map(|stroke| list(&stroke.into())).collect()
        }),
        line: numbers(from, "/L").try_into().ok(),
        color: match kind {
            Kind::TextBox => text_color,
            _ => color(&numbers(from, "/C")),
        },
        width: border_width(from),
        fill: matches!(kind, Kind::Rectangle | Kind::Ellipse)
            .then(|| numbers(from, "/IC"))
            .filter(|parts| !parts.is_empty())
            .map(|parts| color(&parts)),
        font: Font::default(),
        is_bold: false,
        is_italic: false,
        image: None,
        font_size,
        lines: Vec::new(),
        text_width: 0.0,
        text: text(from, "/Contents"),
        author: text(from, "/T"),
        created: created(from),
        replies,
        is_resolved: state.is_some_and(|state| state == "Completed"),
        replaces: None,
        own: None,
        is_locked: flags & LOCKED != 0,
    }
    .with_stamp(from)
}

impl Mark {
    /// Reads the word of a stamp that PhReader made.
    fn with_stamp(mut self, from: &QPdfDictionary) -> Self {
        if self.kind == Kind::Stamp && self.id.starts_with(OWN_ID) {
            self.lines = vec![text(from, "/PhReaderStamp")];
        }
        self
    }
}

fn kind_of(entry: &Entry) -> Kind {
    let ending = array(&entry.dictionary, "/LE").and_then(|ends| ends.get(1));
    let has_head = ending
        .is_some_and(|end| end.get_type() == QPdfObjectType::Name && end.as_name() != "/None");
    match entry.subtype.as_str() {
        "/Highlight" => Kind::Highlight,
        "/Underline" => Kind::Underline,
        "/StrikeOut" => Kind::StrikeThrough,
        "/Text" => Kind::Note,
        "/FreeText" => Kind::TextBox,
        "/Ink" => Kind::Drawing,
        "/Square" => Kind::Rectangle,
        "/Circle" => Kind::Ellipse,
        "/Line" if has_head => Kind::Arrow,
        "/Line" => Kind::Line,
        "/Stamp" => Kind::Stamp,
        "/3D" | "/RichMedia" | "/Movie" | "/Screen" | "/Sound" => Kind::Hidden,
        _ => Kind::Other,
    }
}

/// Looks for a signature that was made. An empty field for one does not count.
fn is_signed(pdf: &QPdf) -> bool {
    const SIGNATURES_EXIST: i64 = 1;
    pdf.get_root()
        .and_then(|root| dictionary(&root, "/AcroForm"))
        .is_some_and(|form| {
            let flags = form.get("/SigFlags");
            let says_so =
                flags.is_some_and(|flags| QPdfScalar::from(flags).as_i64() & SIGNATURES_EXIST != 0);
            says_so || array(&form, "/Fields").is_some_and(|fields| any_signed(&fields, 0))
        })
}

fn any_signed(fields: &QPdfArray, depth: usize) -> bool {
    depth < DEEPEST
        && fields
            .iter()
            .filter(|field| field.get_type() == QPdfObjectType::Dictionary)
            .map(QPdfDictionary::from)
            .any(|field| {
                (name(&field, "/FT") == "/Sig" && field.has("/V"))
                    || array(&field, "/Kids").is_some_and(|kids| any_signed(&kids, depth + 1))
            })
}

pub(super) fn array(from: &QPdfDictionary, key: &str) -> Option<QPdfArray> {
    from.get(key)
        .filter(|value| value.get_type() == QPdfObjectType::Array)
        .map(Into::into)
}

pub(super) fn dictionary(from: &QPdfDictionary, key: &str) -> Option<QPdfDictionary> {
    from.get(key)
        .filter(|value| value.get_type() == QPdfObjectType::Dictionary)
        .map(Into::into)
}

pub(super) fn name(from: &QPdfDictionary, key: &str) -> String {
    from.get(key)
        .filter(|value| value.get_type() == QPdfObjectType::Name)
        .map_or_else(String::new, |value| value.as_name())
}

pub(super) fn text(from: &QPdfDictionary, key: &str) -> String {
    from.get(key)
        .filter(|value| value.get_type() == QPdfObjectType::String)
        // PDF ends lines with a carriage return.
        .map_or_else(String::new, |value| {
            value.as_string().replace("\r\n", "\n").replace('\r', "\n")
        })
}

fn is_number(value: &QPdfObject) -> bool {
    matches!(
        value.get_type(),
        QPdfObjectType::Integer | QPdfObjectType::Real
    )
}

pub(super) fn list(values: &QPdfArray) -> Vec<f64> {
    let values = values.iter().filter(is_number);
    values
        .map(|value| QPdfScalar::from(value).as_f64())
        .collect()
}

pub(super) fn numbers(from: &QPdfDictionary, key: &str) -> Vec<f64> {
    array(from, key).map_or_else(Vec::new, |values| list(&values))
}

pub(super) fn rect(from: &QPdfDictionary) -> Rect {
    let [x1, y1, x2, y2] = numbers(from, "/Rect").try_into().unwrap_or_default();
    [x1.min(x2), y1.min(y2), x1.max(x2), y1.max(y2)]
}

fn border_width(from: &QPdfDictionary) -> f64 {
    let width = dictionary(from, "/BS").and_then(|style| style.get("/W"));
    width.filter(is_number).map_or_else(
        || numbers(from, "/Border").get(2).copied().unwrap_or(1.0),
        |width| QPdfScalar::from(width).as_f64(),
    )
}

pub(super) fn color(parts: &[f64]) -> String {
    match *parts {
        [grey] => color_name([grey; 3]),
        [red, green, blue] => color_name([red, green, blue]),
        [cyan, magenta, yellow, black] => {
            color_name([cyan, magenta, yellow].map(|ink| (1.0 - ink) * (1.0 - black)))
        }
        _ => NO_COLOR.into(),
    }
}

/// Reads the colour and size of words from a line such as `1 0 0 rg /Helv 12 Tf`.
fn default_appearance(line: &str) -> (String, f64) {
    let words: Vec<_> = line.split_whitespace().collect();
    let before = |operator: &str, count: usize| -> Option<Vec<f64>> {
        let at = words.iter().position(|word| *word == operator)?;
        let values = words.get(at.checked_sub(count)?..at)?;
        values.iter().map(|value| value.parse().ok()).collect()
    };
    let parts = before("rg", 3)
        .or_else(|| before("g", 1))
        .or_else(|| before("k", 4));
    let size = before("Tf", 1).and_then(|values| values.first().copied());
    (color(&parts.unwrap_or_default()), size.unwrap_or_default())
}

/// Gives when an annotation was made, or changed when only that is known.
fn created(from: &QPdfDictionary) -> String {
    ["/CreationDate", "/M"]
        .iter()
        .find_map(|key| iso_time(&text(from, key)))
        .unwrap_or_default()
}

/// Turns `D:20261223101200+06'00'` into `2026-12-23T10:12:00+06:00`.
pub(super) fn iso_time(date: &str) -> Option<String> {
    let date = date.strip_prefix("D:").unwrap_or(date);
    let end = date
        .find(|sign: char| !sign.is_ascii_digit())
        .unwrap_or(date.len());
    let (digits, zone) = date.split_at(end);
    let part = |from: usize, to: usize, missing: &'static str| match digits.get(from..to) {
        Some(part) => part.to_owned(),
        None => missing.to_owned(),
    };
    let year = digits.get(0..4)?;
    let zone_digits: String = zone.chars().filter(char::is_ascii_digit).collect();
    let zone = match (zone.chars().next(), zone_digits.get(0..2)) {
        (Some(sign @ ('+' | '-')), Some(hours)) => {
            format!("{sign}{hours}:{}", zone_digits.get(2..4).unwrap_or("00"))
        }
        _ => "Z".into(),
    };
    let time = format!(
        "{year}-{}-{}T{}:{}:{}{zone}",
        part(4, 6, "01"),
        part(6, 8, "01"),
        part(8, 10, "00"),
        part(10, 12, "00"),
        part(12, 14, "00"),
    );
    // Only times that exist; the interface trusts them.
    use time::format_description::well_known::Rfc3339;
    let utc = time::OffsetDateTime::parse(&time, &Rfc3339)
        .ok()?
        .to_offset(time::UtcOffset::UTC);
    utc.format(&Rfc3339).ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_times_of_other_programs() {
        let times = [
            ("D:20261223101200+06'00'", Some("2026-12-23T04:12:00Z")),
            ("D:20261223101200-0330", Some("2026-12-23T13:42:00Z")),
            ("D:20261223101200Z", Some("2026-12-23T10:12:00Z")),
            ("20261223", Some("2026-12-23T00:00:00Z")),
            ("D:2026", Some("2026-01-01T00:00:00Z")),
            ("D:20261399", None),
            ("yesterday", None),
            ("", None),
        ];
        for (date, expected) in times {
            assert_eq!(iso_time(date).as_deref(), expected, "{date}");
        }
    }

    #[test]
    fn reads_the_colour_and_size_of_words() {
        let line = "1 0 0 rg /Helv 12 Tf";
        assert_eq!(default_appearance(line), ("#ff0000".into(), 12.0));
        let line = "/F 9.5 Tf 0.2 g";
        assert_eq!(default_appearance(line), ("#333333".into(), 9.5));
        assert_eq!(default_appearance("Tf rg"), (NO_COLOR.into(), 0.0));
    }
}
