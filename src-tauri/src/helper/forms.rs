//! Fills in the fields of a form in memory. The interface says where every word goes, as for text
//! boxes; what the author gave a field, such as its frame, is read from the file.

use std::collections::HashSet;

use qpdf::{QPdf, QPdfDictionary, QPdfObject, QPdfObjectLike, QPdfObjectType, QPdfScalar};
use serde::{Deserialize, Serialize};

use super::appearance::{Drawing, Pen, font_name};
use super::marks::{Font, Rect, color_parts};
use super::reading::{
    DEEPEST, Entry, ObjectId, array, color, dictionary, entries, id_of, inherited, name, numbers,
    text,
};
use super::writing::{form_of, wrong};
use super::{Failure, Label, appearance};

/// The most parts, lines or bytes of words in one field.
const MOST: usize = 200_000;
/// The largest coordinate; the largest page of a PDF is 14,400.
const FARTHEST: f64 = 100_000.0;
/// Colour of the chosen rows of a list, which is light enough for every dark text.
const CHOSEN: [f64; 3] = [0.6, 0.757, 0.855];
/// The bit of `/Ff` that says that only one button of a field can be on.
const RADIO: i64 = 1 << 15;

/// What a field holds now.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", tag = "type")]
pub enum Value {
    /// Words that were typed, or the choice of a drop-down list.
    Text {
        /// The words.
        text: String,
        /// The place of the choice among the options, from 0.
        #[serde(default)]
        option: Option<u32>,
    },
    /// The choices of a list.
    List {
        /// What the file calls them.
        values: Vec<String>,
        /// Their places among the options, from 0.
        options: Vec<u32>,
    },
    /// Check boxes and radio buttons. [`Look::is_on`] says which are on.
    Button,
}

/// Words in a field.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Line {
    /// Where they begin, from the lower left corner of the field as the person sees it.
    pub x: f64,
    /// Where they stand.
    pub y: f64,
    /// The words.
    pub text: String,
}

/// One place of a field on a page.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Look {
    /// Name of its object in the file as it was opened, as in [`super::marks::Mark::object`].
    pub object: String,
    /// Whether this button is on.
    #[serde(default)]
    pub is_on: bool,
    /// The words that are drawn.
    #[serde(default)]
    pub lines: Vec<Line>,
    /// The rows of a list that are chosen.
    #[serde(default)]
    pub chosen: Vec<Rect>,
    /// Size of the words.
    #[serde(default)]
    pub font_size: f64,
    /// Their font.
    #[serde(default)]
    pub font: Font,
    /// Whether they are bold.
    #[serde(default)]
    pub is_bold: bool,
    /// Whether they lean.
    #[serde(default)]
    pub is_italic: bool,
    /// Their colour, as in `#1a1a1a`.
    #[serde(default)]
    pub color: String,
}

/// A field that was filled in, emptied or changed.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Filled {
    /// What it holds now.
    pub value: Value,
    /// Every place where it is.
    pub looks: Vec<Look>,
}

/// Writes what was filled in. It must come first, because the names of the objects are those of the
/// file as it was opened.
pub(super) fn fill(pdf: &QPdf, fields: &[Filled]) -> Result<(), Failure> {
    if fields.is_empty() {
        return Ok(());
    }
    let entries = entries(pdf)?;
    for Filled { value, looks } in fields {
        let mut widgets = Vec::new();
        for look in looks {
            let entry = entries.iter().find(|entry| {
                entry.subtype == "/Widget" && entry.name.as_ref() == Some(&look.object)
            });
            let entry = entry.ok_or_else(|| wrong("the field is not in the file"))?;
            widgets.push((&entry.dictionary, look));
        }
        match value {
            Value::Button => press(pdf, &widgets)?,
            Value::Text { text, option } => {
                if text.len() > MOST {
                    return Err(wrong("a field is too long"));
                }
                let value = pdf.new_utf8_string(&text.replace('\0', ""));
                let options: Vec<_> = option.iter().copied().collect();
                for (widget, look) in &widgets {
                    write(pdf, widget, &value, &options);
                    draw(pdf, widget, look)?;
                }
            }
            Value::List { values, options } => {
                let names = values.iter().map(|value| pdf.new_utf8_string(value));
                let value: QPdfObject = pdf.new_array_from(names).into();
                for (widget, look) in &widgets {
                    write(pdf, widget, &value, options);
                    draw(pdf, widget, look)?;
                }
            }
        }
    }
    Ok(())
}

/// Finds the field that a place on a page belongs to: the nearest one with a name.
fn field_of(widget: &QPdfDictionary) -> QPdfDictionary {
    let mut at = QPdfDictionary::from(widget.as_object().clone());
    for _ in 0..DEEPEST {
        if at.has("/T") {
            break;
        }
        match dictionary(&at, "/Parent") {
            Some(parent) => at = parent,
            None => break,
        }
    }
    at
}

fn write(pdf: &QPdf, widget: &QPdfDictionary, value: &QPdfObject, options: &[u32]) {
    let field = field_of(widget);
    for from in [widget, &field] {
        // Would be shown in place of the new words, or say something else than the new value.
        for key in ["/V", "/RV", "/I", "/TI"] {
            from.remove(key);
        }
    }
    field.set("/V", value);
    if !options.is_empty() && name_above(widget, "/FT") == "/Ch" {
        let mut options = options.to_vec();
        options.sort_unstable();
        let places = options.iter().map(|at| pdf.new_integer(i64::from(*at)));
        field.set("/I", pdf.new_array_from(places.map(QPdfObject::from)));
    }
}

/// Reads a name that a place on a page can leave to its field.
fn name_above(widget: &QPdfDictionary, key: &str) -> String {
    inherited(widget, key)
        .filter(|value| value.get_type() == QPdfObjectType::Name)
        .map(|value| value.as_name())
        .unwrap_or_default()
}

/// Turns the buttons of one field on and off.
fn press(pdf: &QPdf, widgets: &[(&QPdfDictionary, &Look)]) -> Result<(), Failure> {
    let mut states = Vec::new();
    for (widget, look) in widgets {
        let on = match on_state(widget) {
            Some(on) => on,
            None => {
                draw_button(pdf, widget)?;
                "/Yes".to_owned()
            }
        };
        states.push((*widget, look.is_on, on));
    }
    // Buttons that are on together have the same name.
    let chosen = states.iter().find(|(_, is_on, _)| *is_on);
    let value = chosen.map_or("/Off", |(_, _, on)| on.as_str());
    for (widget, is_on, on) in &states {
        let field = field_of(widget);
        widget.remove("/V");
        field.set("/V", pdf.new_name(value));
        let state = if *is_on { on.as_str() } else { "/Off" };
        widget.set("/AS", pdf.new_name(state));
    }
    Ok(())
}

/// Finds what the file calls a button that is on.
fn on_state(widget: &QPdfDictionary) -> Option<String> {
    let looks = dictionary(&dictionary(widget, "/AP")?, "/N")?;
    let states: Vec<_> = looks
        .keys()
        .into_iter()
        .filter(|key| key != "/Off")
        .collect();
    let now = name(widget, "/AS");
    states
        .iter()
        .find(|state| **state == now)
        .or(states.first())
        .cloned()
}

/// Width and height of a place as the person sees it, and its quarter turns against the clock.
fn space_of(widget: &QPdfDictionary) -> Result<(f64, f64, u32), Failure> {
    let rect: Option<Rect> = numbers(widget, "/Rect").try_into().ok();
    let [x1, y1, x2, y2] = rect.ok_or_else(|| wrong("the field has no place"))?;
    let (width, height) = ((x2 - x1).abs(), (y2 - y1).abs());
    if width > FARTHEST || height > FARTHEST {
        return Err(wrong("the field is too large"));
    }
    let about = dictionary(widget, "/MK");
    let angle = about.and_then(|about| about.get("/R"));
    let angle = angle.map_or(0, |angle| QPdfScalar::from(angle).as_i64());
    let turns = u32::try_from((angle / 90).rem_euclid(4)).unwrap_or_default();
    Ok(match turns % 2 {
        0 => (width, height, turns),
        _ => (height, width, turns),
    })
}

/// Reads a colour of the frame.
fn frame_color(widget: &QPdfDictionary, key: &str) -> Option<[f64; 3]> {
    let parts = numbers(&dictionary(widget, "/MK")?, key);
    if parts.is_empty() {
        return None;
    }
    color_parts(&color(&parts))
}

/// Draws the background and the frame that the author gave a field. Gives the width of the frame.
fn frame(pen: &mut Pen, widget: &QPdfDictionary, (width, height): (f64, f64)) -> f64 {
    if let Some(back) = frame_color(widget, "/BG") {
        pen.color(back);
        pen.put(&[0.0, 0.0, width, height], "re f");
    }
    let Some(line) = frame_color(widget, "/BC") else {
        return 0.0;
    };
    let style = dictionary(widget, "/BS");
    let thickness = style.as_ref().and_then(|style| style.get("/W"));
    let thickness = thickness.map_or(1.0, |width| QPdfScalar::from(width).as_f64());
    let thickness = thickness.clamp(0.0, width.min(height) / 2.0);
    if thickness == 0.0 {
        return 0.0;
    }
    let half = thickness / 2.0;
    pen.color(line);
    pen.put(&[thickness], "w");
    match style.map(|style| name(&style, "/S")).as_deref() {
        Some("/U") => {
            pen.polyline(&[0.0, half, width, half]);
            pen.word("S");
        }
        kind => {
            if kind == Some("/D") {
                pen.word("[3] 0 d");
            }
            pen.put(&[half, half, width - thickness, height - thickness], "re S");
        }
    }
    thickness
}

fn draw(pdf: &QPdf, widget: &QPdfDictionary, look: &Look) -> Result<(), Failure> {
    let (width, height, turns) = space_of(widget)?;
    let places = look.lines.iter().flat_map(|line| [&line.x, &line.y]);
    let mut numbers = places
        .chain(look.chosen.iter().flatten())
        .chain([&look.font_size]);
    let letters: usize = look.lines.iter().map(|line| line.text.len()).sum();
    if !numbers.all(|number| number.abs() <= FARTHEST)
        || letters.max(look.lines.len()).max(look.chosen.len()) > MOST
    {
        return Err(wrong("the words of a field do not fit"));
    }
    let color = color_parts(&look.color).ok_or_else(|| wrong("the colour is not known"))?;
    let mut pen = Pen::default();
    pen.word("q");
    let edge = frame(&mut pen, widget, (width, height));
    pen.word("Q\n/Tx BMC\nq");
    let inner = [
        edge,
        edge,
        (width - 2.0 * edge).max(0.0),
        (height - 2.0 * edge).max(0.0),
    ];
    pen.put(&inner, "re W n");
    pen.color(CHOSEN);
    for [left, bottom, right, top] in &look.chosen {
        pen.put(&[*left, *bottom, right - left, top - bottom], "re f");
    }
    if !look.lines.is_empty() {
        pen.color(color);
        pen.word("BT");
        pen.font(
            font_name(look.font, look.is_bold, look.is_italic),
            look.font_size,
        );
        for line in &look.lines {
            pen.words([line.x, line.y], &line.text)
                .map_err(|_: appearance::NoSuchSign| wrong("a sign is not in the fonts"))?;
        }
        pen.word("ET");
    }
    pen.word("Q\nEMC");
    let normal = pdf.new_dictionary();
    normal.set("/N", form_of(pdf, &drawing(pen, width, height, turns)));
    widget.set("/AP", &normal);
    Ok(())
}

fn drawing(pen: Pen, width: f64, height: f64, turns: u32) -> Drawing {
    Drawing {
        content: pen.0,
        space: [0.0, 0.0, width, height],
        turns,
        is_marker: false,
    }
}

/// Gives a button that has no drawings one for on and one for off.
fn draw_button(pdf: &QPdf, widget: &QPdfDictionary) -> Result<(), Failure> {
    let (width, height, turns) = space_of(widget)?;
    let flags = inherited(widget, "/Ff").map_or(0, |flags| QPdfScalar::from(flags).as_i64());
    let states = pdf.new_dictionary();
    for (state, is_on) in [("/Off", false), ("/Yes", true)] {
        let mut pen = Pen::default();
        frame(&mut pen, widget, (width, height));
        if is_on {
            let side = width.min(height);
            let at = |x: f64, y: f64| {
                [
                    width / 2.0 + (x - 0.5) * side,
                    height / 2.0 + (y - 0.5) * side,
                ]
            };
            pen.color([0.0; 3]);
            if flags & RADIO != 0 {
                let ([left, bottom], [right, top]) = (at(0.27, 0.27), at(0.73, 0.73));
                pen.ellipse([left, bottom, right, top]);
                pen.word("f");
            } else {
                pen.put(&[side * 0.12], "w");
                pen.word("[] 0 d");
                pen.polyline(&[at(0.2, 0.5), at(0.42, 0.27), at(0.8, 0.76)].concat());
                pen.word("S");
            }
        }
        states.set(state, form_of(pdf, &drawing(pen, width, height, turns)));
    }
    let normal = pdf.new_dictionary();
    normal.set("/N", &states);
    widget.set("/AP", &normal);
    Ok(())
}

/// Finds the words for fields that are above their places, as for most groups of buttons.
pub(super) fn labels(entries: &[Entry]) -> Vec<Label> {
    let widgets = entries.iter().filter(|entry| entry.subtype == "/Widget");
    widgets
        .filter_map(|entry| {
            let object = entry.name.clone()?;
            let mut at = dictionary(&entry.dictionary, "/Parent")?;
            if entry.dictionary.has("/TU") {
                return None;
            }
            for _ in 0..DEEPEST {
                let text = text(&at, "/TU");
                if !text.is_empty() {
                    return Some(Label { object, text });
                }
                at = dictionary(&at, "/Parent")?;
            }
            None
        })
        .collect()
}

/// Lists the names and values of all fields, to compare them with those that were written.
pub(super) fn values(pdf: &QPdf) -> Vec<(String, String)> {
    let form = pdf
        .get_root()
        .and_then(|root| dictionary(&root, "/AcroForm"));
    let mut found = Vec::new();
    if let Some(form) = form {
        collect(&form, "/Fields", "", &mut HashSet::new(), &mut found, 0);
    }
    found
}

fn collect(
    from: &QPdfDictionary,
    key: &str,
    above: &str,
    seen: &mut HashSet<ObjectId>,
    found: &mut Vec<(String, String)>,
    depth: usize,
) {
    let kids = array(from, key).filter(|_| depth < DEEPEST);
    for kid in kids.iter().flat_map(|kids| kids.iter()) {
        if kid.get_type() != QPdfObjectType::Dictionary
            || (kid.is_indirect() && !seen.insert(id_of(&kid)))
        {
            continue;
        }
        let kid = QPdfDictionary::from(kid);
        let own = text(&kid, "/T");
        let full = if own.is_empty() {
            above.to_owned()
        } else {
            format!("{above}.{own}")
        };
        for key in ["/V", "/AS"] {
            if let Some(value) = kid.get(key) {
                found.push((full.clone(), said(&value)));
            }
        }
        collect(&kid, "/Kids", &full, seen, found, depth + 1);
    }
}

fn said(value: &QPdfObject) -> String {
    match value.get_type() {
        QPdfObjectType::Name => value.as_name(),
        QPdfObjectType::String => value.as_string(),
        QPdfObjectType::Array => {
            let list = qpdf::QPdfArray::from(value.clone());
            let all: Vec<_> = list
                .iter()
                .filter(|item| item.get_type() == QPdfObjectType::String)
                .map(|item| item.as_string())
                .collect();
            all.join("\n")
        }
        // Such as the content of a signature.
        _ => String::new(),
    }
}
