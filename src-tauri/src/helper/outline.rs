//! The bookmarks of a document and the places they lead to.

use std::collections::{HashMap, HashSet};

use qpdf::{QPdf, QPdfArray, QPdfDictionary, QPdfObject, QPdfObjectLike, QPdfObjectType};

use super::reading::{DEEPEST, ObjectId, array, dictionary, id_of, name};

/// The places in a document that have a name.
pub(super) struct Places(HashMap<Vec<u8>, QPdfArray>);

impl Places {
    /// Reads the names of a document.
    pub fn of(pdf: &QPdf) -> Self {
        let mut places = Self(HashMap::new());
        let Some(root) = pdf.get_root() else {
            return places;
        };
        if let Some(old) = dictionary(&root, "/Dests") {
            for key in old.keys() {
                if let Some(place) = old.get(&key).and_then(to_array) {
                    let key = key.trim_start_matches('/').as_bytes().to_vec();
                    places.0.insert(key, place);
                }
            }
        }
        let tree = dictionary(&root, "/Names").and_then(|names| dictionary(&names, "/Dests"));
        if let Some(tree) = tree {
            places.read(&tree, 0);
        }
        places
    }

    fn read(&mut self, node: &QPdfDictionary, depth: usize) {
        if let Some(items) = array(node, "/Names") {
            for at in (0..items.len()).step_by(2) {
                let place = items.get(at + 1).and_then(to_array);
                if let (Some(name), Some(place)) = (items.get(at), place)
                    && name.get_type() == QPdfObjectType::String
                {
                    self.0.insert(name.as_binary_string(), place);
                }
            }
        }
        for kid in array(node, "/Kids")
            .filter(|_| depth < DEEPEST)
            .iter()
            .flat_map(|kids| kids.iter())
            .filter(|kid| kid.get_type() == QPdfObjectType::Dictionary)
        {
            self.read(&kid.into(), depth + 1);
        }
    }

    /// Finds where a bookmark or a link leads inside the document: a page and how to show it. Gives
    /// nothing when it leads elsewhere or does something else.
    pub fn target(&self, from: &QPdfDictionary) -> Option<QPdfArray> {
        let place = from.get("/Dest").or_else(|| {
            let action = dictionary(from, "/A").filter(|action| name(action, "/S") == "/GoTo");
            action?.get("/D")
        })?;
        match place.get_type() {
            QPdfObjectType::String => self.named(&place.as_binary_string()),
            QPdfObjectType::Name => self.named(place.as_name().trim_start_matches('/').as_bytes()),
            _ => to_array(place),
        }
    }

    fn named(&self, name: &[u8]) -> Option<QPdfArray> {
        // A copy, because the caller may change it.
        self.0
            .get(name)
            .and_then(|place| to_array(place.as_object().clone()))
    }
}

/// Reads a place, which can also be in a dictionary.
fn to_array(place: QPdfObject) -> Option<QPdfArray> {
    let place = match place.get_type() {
        QPdfObjectType::Dictionary => QPdfDictionary::from(place).get("/D")?,
        _ => place,
    };
    (place.get_type() == QPdfObjectType::Array).then(|| place.into())
}

/// The page that a place is on.
pub(super) fn page_of(place: &QPdfArray) -> Option<ObjectId> {
    let page = place.get(0)?;
    page.is_indirect().then(|| id_of(&page))
}

/// Lists the entries that are directly in a bookmark or in the whole outline.
fn inside(parent: &QPdfDictionary, seen: &mut HashSet<ObjectId>) -> Vec<QPdfDictionary> {
    let mut items = Vec::new();
    let mut next = dictionary(parent, "/First");
    while let Some(item) = next {
        // A damaged file can go in a circle.
        if !seen.insert(id_of(&item)) {
            break;
        }
        next = dictionary(&item, "/Next");
        items.push(item);
    }
    items
}

/// Takes out the bookmarks of pages that are gone. One with others inside that still lead somewhere
/// stays as their heading.
pub(super) fn forget(pdf: &QPdf, gone: &HashSet<ObjectId>) {
    let outline = pdf
        .get_root()
        .and_then(|root| dictionary(&root, "/Outlines"));
    if let Some(outline) = outline {
        let work = Forgetting {
            pdf,
            gone,
            places: Places::of(pdf),
        };
        work.clean(&outline, &mut HashSet::new(), 0);
    }
}

struct Forgetting<'a> {
    pdf: &'a QPdf,
    gone: &'a HashSet<ObjectId>,
    places: Places,
}

impl Forgetting<'_> {
    /// Cleans what is inside and gives how many entries are left there.
    fn clean(&self, parent: &QPdfDictionary, seen: &mut HashSet<ObjectId>, depth: usize) -> usize {
        let items = inside(parent, seen);
        let before = items.len();
        let mut left = Vec::new();
        for item in items {
            let inner = if depth < DEEPEST {
                self.clean(&item, seen, depth + 1)
            } else {
                0
            };
            let page = self.places.target(&item).as_ref().and_then(page_of);
            let is_gone = page.is_some_and(|page| self.gone.contains(&page));
            if is_gone && inner == 0 {
                continue;
            }
            if is_gone {
                item.remove("/Dest");
                item.remove("/A");
            }
            left.push(item);
        }
        if left.len() < before {
            let was_open = parent
                .get("/Count")
                .is_none_or(|count| qpdf::QPdfScalar::from(count).as_i64() > 0);
            join(self.pdf, parent, &left, was_open);
        }
        left.len()
    }
}

/// Makes entries the ones that are inside a bookmark or the outline.
fn join(pdf: &QPdf, parent: &QPdfDictionary, items: &[QPdfDictionary], is_open: bool) {
    for key in ["/First", "/Last", "/Count"] {
        parent.remove(key);
    }
    let (Some(first), Some(last)) = (items.first(), items.last()) else {
        return;
    };
    parent.set("/First", first);
    parent.set("/Last", last);
    let mut seen = 0;
    for (at, item) in items.iter().enumerate() {
        item.set("/Parent", parent);
        for (key, beside) in [("/Prev", at.checked_sub(1)), ("/Next", Some(at + 1))] {
            match beside.and_then(|at| items.get(at)) {
                Some(beside) => item.set(key, beside),
                None => item.remove(key),
            }
        }
        let inner = item.get("/Count").map(qpdf::QPdfScalar::from);
        seen += 1 + inner.map_or(0, |count| count.as_i64().max(0));
    }
    let count = if is_open { seen } else { -seen };
    parent.set("/Count", pdf.new_integer(count));
}

/// A bookmark for a new file.
pub(super) struct Bookmark {
    /// Its words, as an object of the new file.
    pub title: QPdfObject,
    /// Where it leads.
    pub place: Option<QPdfArray>,
    /// The ones inside.
    pub children: Vec<Bookmark>,
}

/// Reads the bookmarks of a document for a new file, where `pages` are its pages by their old
/// numbers. Those of other pages are left out.
pub(super) fn copy(
    from: &QPdf,
    to: &QPdf,
    pages: &HashMap<ObjectId, QPdfDictionary>,
) -> Vec<Bookmark> {
    let outline = from
        .get_root()
        .and_then(|root| dictionary(&root, "/Outlines"));
    let Some(outline) = outline else {
        return Vec::new();
    };
    let places = Places::of(from);
    copy_inside(&outline, to, pages, &places, &mut HashSet::new(), 0)
}

fn copy_inside(
    parent: &QPdfDictionary,
    to: &QPdf,
    pages: &HashMap<ObjectId, QPdfDictionary>,
    places: &Places,
    seen: &mut HashSet<ObjectId>,
    depth: usize,
) -> Vec<Bookmark> {
    if depth > DEEPEST {
        return Vec::new();
    }
    let mut bookmarks = Vec::new();
    for item in inside(parent, seen) {
        let children = copy_inside(&item, to, pages, places, seen, depth + 1);
        let place = places.target(&item);
        let place = place.and_then(|place| copy_place(to, &place, pages));
        let title = item
            .get("/Title")
            .filter(|title| title.get_type() == QPdfObjectType::String);
        if place.is_none() && children.is_empty() {
            continue;
        }
        bookmarks.push(Bookmark {
            title: to
                .new_binary_string(title.map_or_else(Vec::new, |title| title.as_binary_string())),
            place,
            children,
        });
    }
    bookmarks
}

/// Makes the same place in a new file, when its page is there.
pub(super) fn copy_place(
    to: &QPdf,
    place: &QPdfArray,
    pages: &HashMap<ObjectId, QPdfDictionary>,
) -> Option<QPdfArray> {
    let page = pages.get(&page_of(place)?)?;
    let copy = to.new_array();
    copy.push(page);
    for value in place.iter().skip(1) {
        // Only names and numbers belong here.
        let is_plain = value.is_scalar() && !value.is_indirect();
        let value = is_plain.then(|| to.parse_object(&value.to_string()).ok());
        copy.push(value.flatten().unwrap_or_else(|| to.new_null()));
    }
    Some(copy)
}

/// Gives a new file its bookmarks.
pub(super) fn write(pdf: &QPdf, bookmarks: Vec<Bookmark>) {
    let Some(root) = pdf.get_root().filter(|_| !bookmarks.is_empty()) else {
        return;
    };
    let outline: QPdfDictionary = pdf.new_dictionary().into_indirect().into();
    outline.set("/Type", pdf.new_name("/Outlines"));
    write_inside(pdf, &outline, bookmarks, true);
    root.set("/Outlines", &outline);
}

fn write_inside(pdf: &QPdf, parent: &QPdfDictionary, bookmarks: Vec<Bookmark>, is_open: bool) {
    let items: Vec<QPdfDictionary> = bookmarks
        .into_iter()
        .map(|bookmark| {
            let item: QPdfDictionary = pdf.new_dictionary().into_indirect().into();
            item.set("/Title", &bookmark.title);
            if let Some(place) = &bookmark.place {
                item.set("/Dest", place);
            }
            write_inside(pdf, &item, bookmark.children, false);
            item
        })
        .collect();
    join(pdf, parent, &items, is_open);
}
