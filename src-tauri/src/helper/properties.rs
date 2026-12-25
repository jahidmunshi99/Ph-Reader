//! The fonts of a document, and what it says about itself: title, author, subject and keywords. These
//! are in two places, the information dictionary and a packet of XML. The interface reads and changes
//! the packet, because it has a parser for XML; here it only takes its place in the file.

use std::collections::{BTreeSet, HashSet};

use qpdf::{QPdf, QPdfDictionary, QPdfObject, QPdfObjectLike, QPdfObjectType, QPdfStream};
use serde::{Deserialize, Serialize};

use super::reading::{DEEPEST, ObjectId, array, dictionary, id_of, inherited, name, text};
use super::writing::{pdf_date, wrong};
use super::{Failure, Problem, pages};

/// How a font is made.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum FontKind {
    /// Type 1, also in its compact form.
    Type1,
    /// `TrueType`.
    TrueType,
    /// Drawn by the document itself.
    Type3,
    /// Type 1 for many letters.
    Type1Cid,
    /// `TrueType` for many letters.
    TrueTypeCid,
    /// In a way that is not known here.
    Other,
}

/// A font that the pages can use.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Font {
    /// Its name, without the letters that programs put before the name of a part. Can be empty.
    pub name: String,
    /// How it is made.
    pub kind: FontKind,
    /// Whether the document carries it. Otherwise every program takes one that is similar.
    pub is_embedded: bool,
}

/// What a new version says about itself. What is missing stays as it is, and an empty text takes the
/// entry away.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Description {
    /// The title.
    pub title: Option<String>,
    /// Who wrote it.
    pub author: Option<String>,
    /// What it is about.
    pub subject: Option<String>,
    /// Words to find it by.
    pub keywords: Option<String>,
    /// The packet of XML that says the same. Without it the document has none any more, so that no old
    /// words stay.
    pub packet: Option<String>,
    /// The time of the change in ISO 8601.
    pub at: String,
}

impl Description {
    fn entries(&self) -> impl Iterator<Item = (&'static str, &String)> {
        [
            ("/Title", &self.title),
            ("/Author", &self.author),
            ("/Subject", &self.subject),
            ("/Keywords", &self.keywords),
        ]
        .into_iter()
        .filter_map(|(key, value)| Some((key, value.as_ref()?)))
    }
}

/// Changes what a document says about itself.
pub(super) fn describe(pdf: &QPdf, description: &Description) -> Result<(), Failure> {
    let date = pdf_date(&description.at).ok_or_else(|| wrong("a time that does not exist"))?;
    let root = pdf.get_root().ok_or_else(|| wrong("no catalog"))?;
    // A file that has no trailer cannot be opened, and one without information gets a place for it.
    let trailer = pdf.get_trailer().ok_or_else(|| wrong("no trailer"))?;
    let info = dictionary(&trailer, "/Info").unwrap_or_else(|| {
        let info = pdf.new_dictionary().into_indirect();
        trailer.set("/Info", &info);
        info.into()
    });
    for (key, value) in description.entries() {
        if value.is_empty() {
            info.remove(key);
        } else {
            info.set(key, pdf.new_utf8_string(value));
        }
    }
    info.set("/ModDate", pdf.new_string(&date));
    match &description.packet {
        Some(packet) => {
            let entries = [("/Type", "/Metadata"), ("/Subtype", "/XML")];
            let entries = entries.map(|(key, value)| (key, pdf.new_name(value)));
            let stream = pdf.new_stream_with_dictionary(entries, packet);
            root.set("/Metadata", stream.into_indirect());
        }
        None => root.remove("/Metadata"),
    }
    Ok(())
}

/// Checks that a file that was written says what it should.
pub(super) fn check(written: &QPdf, description: &Description) -> Result<(), Failure> {
    let info = written
        .get_trailer()
        .and_then(|trailer| dictionary(&trailer, "/Info"));
    let is_said = info.is_some_and(|info| {
        let mut entries = description.entries();
        entries.all(|(key, value)| text(&info, key) == lines(value))
    });
    let packet = written.get_root().and_then(|root| root.get("/Metadata"));
    let is_same = match (packet.as_ref().and_then(content), &description.packet) {
        (Some(found), Some(wanted)) => found == wanted.as_bytes(),
        (None, None) => true,
        _ => false,
    };
    if is_said && is_same {
        Ok(())
    } else {
        let detail = "the new file says something else about itself";
        Err(Failure::new(Problem::NotValid, detail))
    }
}

/// Writes the ends of lines as [`text`] gives them.
fn lines(value: &str) -> String {
    value.replace("\r\n", "\n").replace('\r', "\n")
}

fn content(object: &QPdfObject) -> Option<Vec<u8>> {
    let stream =
        (object.get_type() == QPdfObjectType::Stream).then(|| QPdfStream::from(object.clone()));
    let data = stream?
        .get_data(qpdf::StreamDecodeLevel::Generalized)
        .ok()?;
    Some(data.to_vec())
}

/// Lists the fonts that the pages, and what lies on them, can use, by their names.
pub(super) fn fonts(pdf: &QPdf) -> Result<Vec<Font>, Failure> {
    let mut search = Search::default();
    for page in pages::all(pdf)? {
        if let Some(resources) = inherited(&page, "/Resources") {
            search.resources(&resources, 0);
        }
        for item in array(&page, "/Annots").iter().flat_map(|list| list.iter()) {
            let looks = (item.get_type() == QPdfObjectType::Dictionary)
                .then(|| QPdfDictionary::from(item))
                .and_then(|item| dictionary(&item, "/AP"));
            // A look is a drawing, or one drawing for each state.
            for look in looks.iter().flat_map(values) {
                search.drawing(&look, 0);
                if look.get_type() == QPdfObjectType::Dictionary {
                    for state in values(&look.into()) {
                        search.drawing(&state, 0);
                    }
                }
            }
        }
    }
    Ok(search.found.into_iter().collect())
}

/// Goes through everything that a page draws.
#[derive(Default)]
struct Search {
    seen: HashSet<ObjectId>,
    found: BTreeSet<Font>,
}

impl Search {
    /// Tells if an object is new. Many pages share the same ones.
    fn is_new(&mut self, object: &QPdfObject) -> bool {
        !object.is_indirect() || self.seen.insert(id_of(object))
    }

    fn resources(&mut self, resources: &QPdfObject, depth: usize) {
        if resources.get_type() != QPdfObjectType::Dictionary
            || depth > DEEPEST
            || !self.is_new(resources)
        {
            return;
        }
        let resources = QPdfDictionary::from(resources.clone());
        for key in ["/XObject", "/Pattern"] {
            for drawing in dictionary(&resources, key).iter().flat_map(values) {
                self.drawing(&drawing, depth + 1);
            }
        }
        for font in dictionary(&resources, "/Font").iter().flat_map(values) {
            if font.get_type() != QPdfObjectType::Dictionary || !self.is_new(&font) {
                continue;
            }
            let font = QPdfDictionary::from(font);
            self.found.insert(read_font(&font));
            // The letters of such a font are small drawings.
            if let Some(own) = font.get("/Resources") {
                self.resources(&own, depth + 1);
            }
        }
    }

    fn drawing(&mut self, drawing: &QPdfObject, depth: usize) {
        if drawing.get_type() != QPdfObjectType::Stream || !self.is_new(drawing) {
            return;
        }
        let about = QPdfStream::from(drawing.clone()).get_dictionary();
        if let Some(resources) = about.get("/Resources") {
            self.resources(&resources, depth);
        }
    }
}

fn values(from: &QPdfDictionary) -> Vec<QPdfObject> {
    let keys = from.keys();
    keys.iter().filter_map(|key| from.get(key)).collect()
}

fn read_font(font: &QPdfDictionary) -> Font {
    // A font for many letters keeps everything in another one.
    let inner = array(font, "/DescendantFonts")
        .and_then(|fonts| fonts.get(0))
        .filter(|inner| inner.get_type() == QPdfObjectType::Dictionary)
        .map(QPdfDictionary::from);
    let about = inner.as_ref().unwrap_or(font);
    let kind = match name(about, "/Subtype").as_str() {
        "/Type1" | "/MMType1" => FontKind::Type1,
        "/TrueType" => FontKind::TrueType,
        "/Type3" => FontKind::Type3,
        "/CIDFontType0" => FontKind::Type1Cid,
        "/CIDFontType2" => FontKind::TrueTypeCid,
        _ => FontKind::Other,
    };
    let descriptor = dictionary(about, "/FontDescriptor");
    let has_file = descriptor.is_some_and(|descriptor| {
        let mut keys = ["/FontFile", "/FontFile2", "/FontFile3"].into_iter();
        keys.any(|key| descriptor.has(key))
    });
    let mut full = name(about, "/BaseFont");
    if full.is_empty() {
        full = name(about, "/Name");
    }
    Font {
        name: plain_name(full.trim_start_matches('/')).to_owned(),
        kind,
        is_embedded: has_file || kind == FontKind::Type3,
    }
}

/// Takes away the six letters before the name of a font of which only a part is in the file.
fn plain_name(name: &str) -> &str {
    match name.split_once('+') {
        Some((tag, rest)) if tag.len() == 6 && tag.bytes().all(|b| b.is_ascii_uppercase()) => rest,
        _ => name,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_font_has_its_name_without_the_tag() {
        assert_eq!(plain_name("ABCDEF+NotoSans-Bold"), "NotoSans-Bold");
        assert_eq!(plain_name("Noto+Sans"), "Noto+Sans");
        assert_eq!(plain_name("abcdef+Sans"), "abcdef+Sans");
        assert_eq!(plain_name("Arial"), "Arial");
    }
}
