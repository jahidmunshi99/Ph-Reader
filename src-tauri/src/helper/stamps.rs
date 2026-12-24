//! Headers and footers, page numbers and watermarks. The interface says what stands where on which
//! page. This part writes it, finds it again in a file that PhReader saved, and takes it out.
//!
//! Every page gets a piece of content of its own for each kind, which names the kind, so that it can
//! be taken out without touching anything else. The settings are kept in the file for the next time.

use qpdf::{
    QPdf, QPdfArray, QPdfDictionary, QPdfObject, QPdfObjectLike, QPdfObjectType, QPdfStream,
};
use serde::{Deserialize, Serialize};

use super::appearance::{Drawing, line, picture};
use super::marks::{Font, color_parts};
use super::objects::{CLOSE, OPEN, PART, append, free_name, own_resources, read_picture};
use super::reading::{array, dictionary, id_of, inherited, name, text};
use super::writing::{form_of, wrong};
use super::{Failure, Picture, pages};

/// The most parts of one kind in a document.
const MOST_PARTS: usize = 200_000;
/// The longest line of words, in bytes.
const LONGEST_LINE: usize = 4_000;
/// The longest settings, in bytes. They can name every page.
const LONGEST_SETTINGS: usize = 1_000_000;
/// The largest number in a matrix.
const FARTHEST: f64 = 1_000_000.0;

/// What is added to many pages at once. A document has each kind once.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum StampKind {
    /// Words at the upper and lower edge.
    Header,
    /// Page numbers.
    Numbers,
    /// Words or a picture over or behind the content.
    Watermark,
}

impl StampKind {
    const ALL: [Self; 3] = [Self::Header, Self::Numbers, Self::Watermark];

    /// What the file calls it.
    fn name(self) -> &'static str {
        match self {
            Self::Header => "/Header",
            Self::Numbers => "/Numbers",
            Self::Watermark => "/Watermark",
        }
    }

    /// What other programs call its layer.
    fn title(self) -> &'static str {
        match self {
            Self::Header => "Header and footer",
            Self::Numbers => "Page numbers",
            Self::Watermark => "Watermark",
        }
    }
}

/// One kind as it is from now on.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Stamp {
    /// Which kind. What the document had of it goes.
    pub kind: StampKind,
    /// The settings of the interface, which only the interface understands. Nothing is there
    /// afterwards when they are missing.
    pub settings: Option<String>,
    /// Everything that is drawn.
    #[serde(default)]
    pub parts: Vec<StampPart>,
}

/// A line of words or a picture on one page.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StampPart {
    /// The lasting number of the page.
    pub page: u32,
    /// The words, or nothing for a picture.
    #[serde(default)]
    pub text: String,
    /// The name of the picture.
    #[serde(default)]
    pub image: Option<String>,
    /// The letters.
    #[serde(default)]
    pub font: Font,
    /// Whether they are bold.
    #[serde(default)]
    pub is_bold: bool,
    /// Their colour, as in `#ffe36e`.
    pub color: String,
    /// From 0 for nothing to 1 for full.
    pub opacity: f64,
    /// Where it is on the page: from letters that are one unit high and begin at zero, or from a
    /// picture that is one unit wide and high.
    pub matrix: [f64; 6],
    /// Whether it is below the content of the page.
    pub is_behind: bool,
}

/// One kind that is in a file.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Stored {
    /// Which kind.
    pub kind: StampKind,
    /// As in [`Stamp::settings`]. Another program can have changed them.
    pub settings: String,
    /// The number of its layer as PDF.js writes it, so that the interface can hide it.
    pub layer: Option<String>,
}

/// Puts one kind on the pages in place of what they had of it.
pub(super) fn apply(pdf: &QPdf, stamp: &Stamp, pictures: &[Picture]) -> Result<(), Failure> {
    take_out(pdf, stamp.kind)?;
    let Some(settings) = &stamp.settings else {
        return Ok(());
    };
    if stamp.parts.len() > MOST_PARTS || settings.len() > LONGEST_SETTINGS {
        return Err(wrong("there is too much to add"));
    }
    let layer = add_layer(pdf, stamp.kind)?;
    let mut parts: Vec<&StampPart> = stamp.parts.iter().collect();
    parts.sort_by_key(|part| (part.page, part.is_behind));
    let all = pages::all(pdf)?;
    // Every page shows the same picture.
    let mut images: Vec<(&str, QPdfStream)> = Vec::new();
    for on_page in parts.chunk_by(|a, b| (a.page, a.is_behind) == (b.page, b.is_behind)) {
        let Some(first) = on_page.first() else {
            continue;
        };
        let page = first.page.checked_sub(1);
        let page = page.and_then(|at| all.get(at as usize));
        let page = page.ok_or_else(|| wrong("the page is not in the file"))?;
        let list = own_resources(pdf, page);
        let mut content = String::from("\n/Artifact BMC\n");
        for part in on_page {
            let form = draw(pdf, page, part, |id| {
                if let Some((_, image)) = images.iter().find(|(known, _)| *known == id) {
                    return Ok(QPdfStream::from(image.as_object().clone()));
                }
                let picture = pictures.iter().find(|picture| picture.id == id);
                let picture = picture.ok_or_else(|| wrong("the picture is missing"))?;
                let image = read_picture(pdf, picture)?;
                let same = QPdfStream::from(image.as_object().clone());
                images.push((id, image));
                Ok(same)
            })?;
            let about = form.get_dictionary();
            about.set("/OC", &layer);
            about.set(PART, pdf.new_name(stamp.kind.name()));
            let name = free_name(&list);
            list.set(&name, &form);
            content += &format!("q {name} Do Q\n");
        }
        content += "EMC\n";
        let piece = pdf.new_stream(content);
        let about = piece.get_dictionary();
        about.set(PART, pdf.new_name(stamp.kind.name()));
        if first.is_behind {
            put_before(pdf, page, &piece);
        } else {
            append(pdf, page, &piece);
        }
    }
    remember(pdf, stamp.kind, settings, &layer)
}

/// Draws one part. `image_of` gives the picture with a name.
fn draw<'a>(
    pdf: &QPdf,
    page: &QPdfDictionary,
    part: &'a StampPart,
    image_of: impl FnOnce(&'a str) -> Result<QPdfStream, Failure>,
) -> Result<QPdfStream, Failure> {
    let color = color_parts(&part.color).ok_or_else(|| wrong("its colour is not known"))?;
    let is_fine = |number: &f64| number.abs() <= FARTHEST;
    if !part.matrix.iter().all(is_fine) || !(0.0..=1.0).contains(&part.opacity) {
        return Err(wrong("a number is too large"));
    }
    if part.text.len() > LONGEST_LINE {
        return Err(wrong("the line is too long"));
    }
    let content = match part.image {
        Some(_) => picture(part.matrix),
        None => line(&part.text, (part.font, part.is_bold), color, part.matrix)
            .map_err(|_| wrong("a sign is not in the fonts"))?,
    };
    let form = form_of(
        pdf,
        &Drawing {
            content: format!("/Strength gs\n{content}"),
            space: pages::whole(page),
            turns: 0,
            is_marker: false,
        },
    );
    let about = form.get_dictionary();
    let resources = dictionary(&about, "/Resources").unwrap_or_else(|| pdf.new_dictionary());
    let strength = pdf.new_dictionary_from([
        ("/Type", pdf.new_name("/ExtGState")),
        ("/ca", pdf.new_real(part.opacity, 3).into()),
        ("/CA", pdf.new_real(part.opacity, 3).into()),
    ]);
    let states = pdf.new_dictionary_from([("/Strength", strength)]);
    resources.set("/ExtGState", &states);
    if let Some(id) = &part.image {
        let images = pdf.new_dictionary();
        images.set("/Im", &image_of(id)?);
        resources.set("/XObject", &images);
    }
    about.set("/Resources", &resources);
    Ok(form)
}

/// Puts a piece before the content of a page.
fn put_before(pdf: &QPdf, page: &QPdfDictionary, piece: &QPdfStream) {
    let list = pdf.new_array();
    list.push(piece);
    for item in pieces(page) {
        list.push(item);
    }
    page.set("/Contents", &list);
}

/// The pieces that the content of a page is made of.
fn pieces(page: &QPdfDictionary) -> Vec<QPdfObject> {
    match page.get("/Contents") {
        Some(old) if old.get_type() == QPdfObjectType::Array => {
            QPdfArray::from(old).iter().collect()
        }
        Some(old) if old.get_type() == QPdfObjectType::Stream => vec![old],
        _ => Vec::new(),
    }
}

/// Which part of the work of PhReader a piece of content or a drawing is, or nothing.
fn part_of(object: &QPdfObject) -> String {
    if object.get_type() != QPdfObjectType::Stream {
        return String::new();
    }
    name(&QPdfStream::from(object.clone()).get_dictionary(), PART)
}

/// Takes one kind out of all pages, with its settings.
fn take_out(pdf: &QPdf, kind: StampKind) -> Result<(), Failure> {
    let Some(entry) = entries(pdf).and_then(|entries| dictionary(&entries, kind.name())) else {
        return Ok(());
    };
    for page in pages::all(pdf)? {
        let old = pieces(&page);
        let is_kind = |piece: &QPdfObject| part_of(piece) == kind.name();
        if !old.iter().any(is_kind) {
            continue;
        }
        let mut left: Vec<_> = old.into_iter().filter(|piece| !is_kind(piece)).collect();
        // The brackets are only there because of what came after them.
        while left.first().is_some_and(|piece| part_of(piece) == OPEN)
            && left.last().is_some_and(|piece| part_of(piece) == CLOSE)
        {
            left.remove(0);
            left.pop();
        }
        page.set("/Contents", pdf.new_array_from(left));
        let list = own_resources(pdf, &page);
        for key in list.keys() {
            if list.get(&key).is_some_and(|drawing| is_kind(&drawing)) {
                list.remove(&key);
            }
        }
    }
    if let Some(layer) = entry.get("/Layer") {
        remove_layer(pdf, &layer);
    }
    forget(pdf, kind);
    Ok(())
}

/// Makes everything that PhReader added an ordinary part of the pages.
pub(super) fn settle(pdf: &QPdf) -> Result<(), Failure> {
    if entries(pdf).is_none() {
        return Ok(());
    }
    for page in pages::all(pdf)? {
        let drawings = inherited(&page, "/Resources")
            .filter(|found| found.get_type() == QPdfObjectType::Dictionary)
            .and_then(|found| dictionary(&found.into(), "/XObject"));
        let drawings = drawings.iter().flat_map(|list| {
            let names = list.keys().into_iter();
            names.filter_map(|name| list.get(&name))
        });
        for object in pieces(&page).into_iter().chain(drawings) {
            if StampKind::ALL
                .map(StampKind::name)
                .contains(&part_of(&object).as_str())
            {
                QPdfStream::from(object).get_dictionary().remove(PART);
            }
        }
    }
    for kind in StampKind::ALL {
        forget(pdf, kind);
    }
    Ok(())
}

/// Lists what can be changed. What another program made a part of the pages is not among it.
pub(super) fn read(pdf: &QPdf) -> Result<Vec<Stored>, Failure> {
    let Some(entries) = entries(pdf) else {
        return Ok(Vec::new());
    };
    let mut found = Vec::new();
    for page in pages::all(pdf)? {
        for piece in pieces(&page) {
            let part = part_of(&piece);
            if !part.is_empty() && !found.contains(&part) {
                found.push(part);
            }
        }
    }
    let kinds = StampKind::ALL.into_iter();
    Ok(kinds
        .filter(|kind| found.iter().any(|part| part == kind.name()))
        .filter_map(|kind| {
            let entry = dictionary(&entries, kind.name())?;
            let layer = entry.get("/Layer").filter(|layer| layer.is_indirect());
            Some(Stored {
                kind,
                settings: text(&entry, "/Settings"),
                layer: layer.map(|layer| match id_of(&layer) {
                    (id, 0) => format!("{id}R"),
                    (id, generation) => format!("{id}R{generation}"),
                }),
            })
        })
        .collect())
}

/// Where PDF lets programs keep their own notes about a document.
const NOTES: &str = "/PieceInfo";
/// The notes of PhReader among them.
const OWN_NOTES: &str = "/PhReader";

/// The settings of all kinds in the file.
fn entries(pdf: &QPdf) -> Option<QPdfDictionary> {
    let notes = dictionary(&pdf.get_root()?, NOTES)?;
    dictionary(&dictionary(&notes, OWN_NOTES)?, "/Private")
}

/// Keeps the settings in the file.
fn remember(
    pdf: &QPdf,
    kind: StampKind,
    settings: &str,
    layer: &QPdfDictionary,
) -> Result<(), Failure> {
    let root = pdf.get_root().ok_or_else(|| wrong("there is no root"))?;
    let part = |of: &QPdfDictionary, key: &str| {
        dictionary(of, key).unwrap_or_else(|| {
            of.set(key, pdf.new_dictionary());
            dictionary(of, key).unwrap_or_else(|| pdf.new_dictionary())
        })
    };
    let own = part(&part(&root, NOTES), OWN_NOTES);
    let now = time::OffsetDateTime::now_utc();
    let form = time::macros::format_description!("D:[year][month][day][hour][minute][second]Z");
    if let Ok(now) = now.format(form) {
        own.set("/LastModified", pdf.new_string(&now));
    }
    let entry = pdf.new_dictionary();
    // qpdf ends a text at a zero.
    let settings = settings.replace('\0', "");
    entry.set("/Settings", pdf.new_utf8_string(&settings));
    entry.set("/Layer", layer);
    part(&own, "/Private").set(kind.name(), &entry);
    Ok(())
}

/// Takes the settings of a kind out of the file, and all notes when they were the last ones.
fn forget(pdf: &QPdf, kind: StampKind) {
    let Some(entries) = entries(pdf) else {
        return;
    };
    entries.remove(kind.name());
    if !entries.keys().is_empty() {
        return;
    }
    if let Some(root) = pdf.get_root()
        && let Some(notes) = dictionary(&root, NOTES)
    {
        notes.remove(OWN_NOTES);
        if notes.keys().is_empty() {
            root.remove(NOTES);
        }
    }
}

/// Makes a layer, which is always visible and not in the list that programs show.
fn add_layer(pdf: &QPdf, kind: StampKind) -> Result<QPdfDictionary, Failure> {
    let root = pdf.get_root().ok_or_else(|| wrong("there is no root"))?;
    let layer = pdf.new_dictionary();
    layer.set("/Type", pdf.new_name("/OCG"));
    layer.set("/Name", pdf.new_utf8_string(kind.title()));
    let layer = QPdfDictionary::from(layer.into_indirect());
    let part = |of: &QPdfDictionary, key: &str| {
        dictionary(of, key).unwrap_or_else(|| {
            let new = pdf.new_dictionary();
            of.set(key, &new);
            new
        })
    };
    let had_layers = dictionary(&root, "/OCProperties").is_some();
    let all = part(&root, "/OCProperties");
    let usual = part(&all, "/D");
    if !had_layers {
        usual.set("/Order", pdf.new_array());
    }
    for (of, key) in [(&all, "/OCGs"), (&usual, "/ON")] {
        let list = array(of, key).unwrap_or_else(|| {
            let new = pdf.new_array();
            of.set(key, &new);
            new
        });
        list.push(&layer);
    }
    Ok(layer)
}

/// Takes a layer of [`add_layer`] out again.
fn remove_layer(pdf: &QPdf, layer: &QPdfObject) {
    let Some(root) = pdf.get_root() else {
        return;
    };
    let Some(all) = dictionary(&root, "/OCProperties") else {
        return;
    };
    let usual = dictionary(&all, "/D");
    for (of, key) in [
        (Some(&all), "/OCGs"),
        (usual.as_ref(), "/ON"),
        (usual.as_ref(), "/OFF"),
        (usual.as_ref(), "/Order"),
        (usual.as_ref(), "/Locked"),
    ] {
        let Some((of, list)) = of.and_then(|of| Some((of, array(of, key)?))) else {
            continue;
        };
        let left = list.iter().filter(|item| id_of(item) != id_of(layer));
        of.set(key, pdf.new_array_from(left));
    }
    if array(&all, "/OCGs").is_some_and(|list| list.is_empty()) {
        root.remove("/OCProperties");
    }
}
