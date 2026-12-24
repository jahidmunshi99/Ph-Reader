//! Finds what is different between two versions of one document. Everything that both pages and
//! programs can see is compared, whatever number an object has. What cannot be named is reported as
//! another change, so nothing is ever left out.

use std::collections::{BTreeMap, HashMap, HashSet};

use qpdf::{
    QPdf, QPdfArray, QPdfDictionary, QPdfObject, QPdfObjectLike, QPdfObjectType, QPdfStream,
    StreamDecodeLevel,
};
use serde::{Deserialize, Serialize};

use crate::helper::marks::Rect;
use crate::helper::reading::{
    DEEPEST, ObjectId, array, dictionary, id_of, inherited, name, rect, text,
};
use crate::helper::{Failure, Problem, describe};

/// What every program that saves a document writes anew. A new version says as much.
const PROGRAMS: &[&str] = &["/ModDate", "/Producer"];
/// The most changes whose places are listed.
const MOST_PLACES: usize = 200;

/// What was changed after a version of a document.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Changed {
    /// New comments and marks.
    pub added: u32,
    /// Comments and marks that are different.
    pub edited: u32,
    /// Comments and marks that are gone.
    pub removed: u32,
    /// Form fields that are different.
    pub fields: u32,
    /// Digital signatures that were added.
    pub signatures: u32,
    /// Pages of the new version whose content is different, from 1.
    pub pages: Vec<u32>,
    /// How many pages there were and are, when that is different.
    pub page_count: Option<(u32, u32)>,
    /// Title, author and other words about the document.
    pub properties: bool,
    /// Proof for checking the signatures later. It changes nothing that can be seen.
    pub proofs: bool,
    /// Anything else, for example bookmarks, scripts or attached files.
    pub other: bool,
    /// Where new and different comments and fields are.
    pub places: Vec<Changing>,
}

/// A comment or a field that was added or changed.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Changing {
    /// Its page in the new version, from 1.
    pub page: u32,
    /// Where it is on the page.
    pub rect: Rect,
    /// Whether it is a form field.
    pub is_field: bool,
    /// Who made it, when that is known.
    pub author: String,
}

impl Changed {
    /// Whether nothing is different, or only the proof that signatures need later.
    pub fn is_nothing(&self) -> bool {
        *self
            == Self {
                proofs: self.proofs,
                ..Self::default()
            }
    }

    /// Whether a comment or a mark is different.
    pub fn has_comments(&self) -> bool {
        self.added + self.edited + self.removed > 0
    }
}

/// One version of a document, as far as it is needed to compare it.
struct Version {
    root: QPdfDictionary,
    info: Option<QPdfDictionary>,
    pages: Vec<QPdfDictionary>,
    /// Objects that are compared on their own: pages, annotations and fields, with their names.
    own: HashMap<ObjectId, String>,
    /// The fields with all their parts, by their full names.
    fields: BTreeMap<String, Vec<QPdfDictionary>>,
    /// Where the parts of the fields are.
    in_fields: HashSet<ObjectId>,
}

impl Version {
    fn read(pdf: &QPdf) -> Result<Self, Failure> {
        let unreadable =
            |error: &qpdf::QPdfError| Failure::new(Problem::Unreadable, describe(error));
        let pages = pdf.get_pages().map_err(|error| unreadable(&error))?;
        let root = pdf
            .get_root()
            .ok_or_else(|| Failure::new(Problem::Unreadable, "no catalogue"))?;
        let trailer = pdf.get_trailer();
        let mut version = Self {
            info: trailer.and_then(|trailer| dictionary(&trailer, "/Info")),
            pages: Vec::new(),
            own: HashMap::new(),
            fields: BTreeMap::new(),
            in_fields: HashSet::new(),
            root,
        };
        let form = dictionary(&version.root, "/AcroForm");
        if let Some(fields) = form.and_then(|form| array(&form, "/Fields")) {
            version.list(&fields, "", &[], 0);
        }
        for (page, number) in pages.into_iter().zip(1_u32..) {
            version.own.insert(id_of(&page), format!("page {number}"));
            for item in annotations(&page) {
                // Two versions keep the numbers of what they share.
                let id = id_of(&item);
                version.own.insert(id, format!("item {id:?}"));
            }
            version.pages.push(page);
        }
        Ok(version)
    }

    /// Adds the fields of a list. A field gets what the ones above it say, because its value can be
    /// there.
    fn list(&mut self, fields: &QPdfArray, above: &str, over: &[QPdfDictionary], depth: usize) {
        if depth > DEEPEST {
            return;
        }
        for item in fields.iter() {
            if item.get_type() != QPdfObjectType::Dictionary {
                continue;
            }
            let field = QPdfDictionary::from(item);
            let id = id_of(&field);
            if id.0 != 0 && !self.in_fields.insert(id) {
                continue;
            }
            let own = text(&field, "/T");
            let full = match (above.is_empty(), own.is_empty()) {
                (_, true) => above.to_owned(),
                (true, false) => own,
                (false, false) => format!("{above}.{own}"),
            };
            let kids = array(&field, "/Kids");
            let mut all: Vec<_> = over.iter().map(copy).collect();
            all.push(field);
            if let Some(kids) = kids.filter(|kids| !kids.is_empty()) {
                self.list(&kids, &full, &all, depth + 1);
            } else {
                self.fields.entry(full).or_default().extend(all);
            }
        }
    }
}

/// Another handle of the same dictionary.
pub(super) fn copy(from: &QPdfDictionary) -> QPdfDictionary {
    from.as_object().clone().into()
}

fn annotations(page: &QPdfDictionary) -> Vec<QPdfDictionary> {
    let items = array(page, "/Annots");
    let items = items.iter().flat_map(|items| items.iter());
    items
        .filter(|item| item.get_type() == QPdfObjectType::Dictionary)
        .map(Into::into)
        .collect()
}

fn raw_data(stream: &QPdfStream) -> Option<Vec<u8>> {
    let data = stream.get_data(StreamDecodeLevel::None).ok()?;
    // There may be no memory behind empty data, so it is not touched.
    Some(if data.is_empty() {
        Vec::new()
    } else {
        data.to_vec()
    })
}

/// Compares two versions of a document.
struct Comparison<'a> {
    old: &'a Version,
    new: &'a Version,
    /// Pairs that are the same, or were compared already as a part of something larger.
    same: HashSet<(ObjectId, ObjectId)>,
}

impl Comparison<'_> {
    /// Tells if two objects with everything in them are the same.
    fn is_same(&mut self, old: Option<QPdfObject>, new: Option<QPdfObject>) -> bool {
        let mut found = HashSet::new();
        let mut work = vec![(old, new)];
        while let Some(pair) = work.pop() {
            let (old, new) = match pair {
                (Some(old), Some(new)) => (old, new),
                (None, None) => continue,
                (Some(one), None) | (None, Some(one)) if one.get_type() == QPdfObjectType::Null => {
                    continue;
                }
                _ => return false,
            };
            if old.get_type() != new.get_type() {
                return false;
            }
            let ids = (id_of(&old), id_of(&new));
            if old.is_indirect() && new.is_indirect() {
                match (self.old.own.get(&ids.0), self.new.own.get(&ids.1)) {
                    (None, None) => {}
                    // These are compared on their own.
                    (Some(old), Some(new)) if old == new => continue,
                    _ => return false,
                }
                if self.same.contains(&ids) || !found.insert(ids) {
                    continue;
                }
            }
            match old.get_type() {
                QPdfObjectType::Array => {
                    let (old, new) = (QPdfArray::from(old), QPdfArray::from(new));
                    if old.len() != new.len() {
                        return false;
                    }
                    work.extend(old.iter().zip(new.iter()).map(|(a, b)| (Some(a), Some(b))));
                }
                QPdfObjectType::Dictionary => {
                    push_entries(&old.into(), &new.into(), &[], &mut work);
                }
                QPdfObjectType::Stream => {
                    let (old, new) = (QPdfStream::from(old), QPdfStream::from(new));
                    match (raw_data(&old), raw_data(&new)) {
                        (Some(old), Some(new)) if old == new => {}
                        _ => return false,
                    }
                    let (old, new) = (old.get_dictionary(), new.get_dictionary());
                    push_entries(&old, &new, &["/Length"], &mut work);
                }
                QPdfObjectType::String => {
                    if old.as_binary_string() != new.as_binary_string() {
                        return false;
                    }
                }
                // An indirect object is written as its number, so its value is asked for.
                QPdfObjectType::Name if old.as_name() == new.as_name() => {}
                QPdfObjectType::Boolean if old.as_bool() == new.as_bool() => {}
                QPdfObjectType::Null => {}
                QPdfObjectType::Integer | QPdfObjectType::Real => {
                    let number = |value: QPdfObject| qpdf::QPdfScalar::from(value).as_f64();
                    if number(old).to_bits() != number(new).to_bits() {
                        return false;
                    }
                }
                _ => return false,
            }
        }
        self.same.extend(found);
        true
    }

    /// Tells if two dictionaries are the same without some of their entries.
    fn is_same_without(
        &mut self,
        old: Option<&QPdfDictionary>,
        new: Option<&QPdfDictionary>,
        without: &[&str],
    ) -> bool {
        let keys: HashSet<String> = [old, new]
            .into_iter()
            .flatten()
            .flat_map(QPdfDictionary::keys)
            .filter(|key| !without.contains(&key.as_str()))
            .collect();
        keys.iter().all(|key| {
            let get = |from: Option<&QPdfDictionary>| from.and_then(|from| from.get(key));
            self.is_same(get(old), get(new))
        })
    }

    fn is_same_item(&mut self, old: &QPdfDictionary, new: &QPdfDictionary) -> bool {
        self.is_same_without(Some(old), Some(new), &["/P", "/Parent"])
    }

    fn run(mut self) -> Changed {
        let (old, new) = (self.old, self.new);
        let mut changed = Changed::default();
        let count = |version: &Version| u32::try_from(version.pages.len()).unwrap_or(u32::MAX);
        if old.pages.len() != new.pages.len() {
            changed.page_count = Some((count(old), count(new)));
        }
        let fields = self.fields(&mut changed);
        for (index, number) in (0..old.pages.len().max(new.pages.len())).zip(1_u32..) {
            let (was, is) = (old.pages.get(index), new.pages.get(index));
            if let (Some(was), Some(is)) = (was, is) {
                let is_same = self.is_same_without(Some(was), Some(is), &["/Annots", "/Parent"]);
                // These can be said by the groups around the pages.
                let from_above = ["/Resources", "/MediaBox", "/CropBox", "/Rotate"];
                if !is_same
                    || !from_above
                        .iter()
                        .all(|key| self.is_same(inherited(was, key), inherited(is, key)))
                {
                    changed.pages.push(number);
                }
            }
            self.annotations(was, is, number, &fields, &mut changed);
        }
        changed.properties = !self.is_same_without(old.info.as_ref(), new.info.as_ref(), PROGRAMS)
            || !self.is_same(old.root.get("/Metadata"), new.root.get("/Metadata"));
        changed.proofs = !self.is_same(old.root.get("/DSS"), new.root.get("/DSS"));
        changed.other |= !self.is_same_without(
            Some(&old.root),
            Some(&new.root),
            &[
                "/Pages",
                "/AcroForm",
                "/Metadata",
                "/DSS",
                "/Extensions",
                "/Version",
            ],
        );
        let forms = [old, new].map(|version| dictionary(&version.root, "/AcroForm"));
        let [was, is] = &forms;
        // Filling in and signing need some of these.
        let mut without = vec!["/Fields", "/SigFlags"];
        if changed.fields + changed.signatures > 0 {
            without.extend(["/DR", "/DA", "/NeedAppearances"]);
        }
        changed.other |= !self.is_same_without(was.as_ref(), is.as_ref(), &without);
        changed
    }

    /// Compares the fields and gives the objects of those that are different.
    fn fields(&mut self, changed: &mut Changed) -> HashSet<ObjectId> {
        let (old, new) = (self.old, self.new);
        let names: HashSet<_> = old.fields.keys().chain(new.fields.keys()).collect();
        let mut different = HashSet::new();
        for full in names {
            let (was, is) = (old.fields.get(full), new.fields.get(full));
            let is_same = match (was, is) {
                (Some(was), Some(is)) => {
                    was.len() == is.len()
                        && was.iter().zip(is).all(|(was, is)| {
                            let without = ["/P", "/Parent", "/Kids"];
                            self.is_same_without(Some(was), Some(is), &without)
                        })
                }
                _ => false,
            };
            if is_same {
                continue;
            }
            different.extend(is.into_iter().flatten().map(id_of));
            let says = |parts: Option<&Vec<QPdfDictionary>>, key: &str| {
                parts.is_some_and(|parts| parts.iter().any(|part| part.has(key)))
            };
            let is_signature = is.is_some_and(|parts| {
                let mut kinds = parts.iter().map(|part| name(part, "/FT"));
                kinds.any(|kind| kind == "/Sig")
            });
            if is_signature && !says(was, "/V") && says(is, "/V") {
                changed.signatures += 1;
            } else {
                changed.fields += 1;
            }
        }
        different
    }

    fn annotations(
        &mut self,
        was: Option<&QPdfDictionary>,
        is: Option<&QPdfDictionary>,
        page: u32,
        fields: &HashSet<ObjectId>,
        changed: &mut Changed,
    ) {
        let mut gone: Vec<_> = was.map(annotations).unwrap_or_default();
        for item in is.map(annotations).unwrap_or_default() {
            let id = id_of(&item);
            let before = gone.iter().position(|old| match id.0 {
                0 => self.is_same_item(old, &item),
                _ => id_of(old) == id,
            });
            let before = before.map(|index| gone.remove(index));
            let is_field = self.new.in_fields.contains(&id);
            let is_same = if is_field {
                // A field that was in the form before must not appear on a page now.
                if before.is_none() && !fields.contains(&id) {
                    changed.other = true;
                }
                !fields.contains(&id)
            } else {
                before
                    .as_ref()
                    .is_some_and(|before| self.is_same_item(before, &item))
            };
            if is_same {
                continue;
            }
            let kind = name(&item, "/Subtype");
            if !is_field {
                match kind.as_str() {
                    // The window of a comment comes with it and shows the same words.
                    "/Popup" => continue,
                    // These do something instead of saying something.
                    "/Link" | "/Widget" | "/Screen" | "/Movie" | "/RichMedia" | "/3D" => {
                        changed.other = true;
                    }
                    _ if before.is_some() => changed.edited += 1,
                    _ => changed.added += 1,
                }
            }
            if changed.places.len() < MOST_PLACES {
                changed.places.push(Changing {
                    page,
                    rect: rect(&item),
                    is_field,
                    author: if is_field {
                        String::new()
                    } else {
                        text(&item, "/T")
                    },
                });
            }
        }
        for item in gone {
            match name(&item, "/Subtype").as_str() {
                "/Popup" => {}
                "/Widget" if self.old.in_fields.contains(&id_of(&item)) => {
                    // When its field is still there, nobody can see it any more.
                    changed.other |= self.new.in_fields.contains(&id_of(&item));
                }
                "/Link" | "/Widget" | "/Screen" | "/Movie" | "/RichMedia" | "/3D" => {
                    changed.other = true;
                }
                _ => changed.removed += 1,
            }
        }
    }
}

type Pair = (Option<QPdfObject>, Option<QPdfObject>);

fn push_entries(
    old: &QPdfDictionary,
    new: &QPdfDictionary,
    without: &[&str],
    work: &mut Vec<Pair>,
) {
    let mut keys: HashSet<String> = old.keys().into_iter().collect();
    keys.extend(new.keys());
    let keys = keys
        .iter()
        .filter(|key| !without.contains(&key.as_str()) && *key != "/Parent");
    work.extend(keys.map(|key| (old.get(key), new.get(key))));
}

/// Compares two versions of a document.
pub fn compare(old: &QPdf, new: &QPdf) -> Result<Changed, Failure> {
    let (old, new) = (Version::read(old)?, Version::read(new)?);
    let comparison = Comparison {
        old: &old,
        new: &new,
        same: HashSet::new(),
    };
    Ok(comparison.run())
}
