//! Finds how many pages fit into a file of a certain size.

use std::collections::{HashMap, HashSet};

use qpdf::{
    QPdf, QPdfArray, QPdfDictionary, QPdfObject, QPdfObjectLike, QPdfObjectType, QPdfScalar,
    QPdfStream,
};

use super::Failure;
use super::pages::all;
use super::reading::{ObjectId, id_of, name};

/// Bytes of a file without pages.
const EMPTY_FILE: u64 = 1_000;
/// Bytes that an object needs besides its content.
const AROUND: u64 = 20;

/// Goes through the pages and begins a new part where the next page would make it too large. What
/// several pages share, such as fonts, counts once in each part.
pub(super) fn divide(pdf: &QPdf, limit: u64) -> Result<Vec<u32>, Failure> {
    let mut sizes = HashMap::new();
    let mut lengths = Vec::new();
    let mut part: HashSet<ObjectId> = HashSet::new();
    let (mut size, mut length) = (EMPTY_FILE, 0);
    for page in all(pdf)? {
        let needs = objects_of(page, &mut sizes);
        let size_of = |id: &ObjectId| sizes.get(id).copied().unwrap_or_default();
        let more: u64 = needs.difference(&part).map(size_of).sum();
        if length > 0 && size + more > limit {
            lengths.push(length);
            part.clear();
            length = 0;
            size = EMPTY_FILE + needs.iter().map(size_of).sum::<u64>();
        } else {
            size += more;
        }
        part.extend(needs);
        length += 1;
    }
    lengths.push(length);
    Ok(lengths)
}

/// Lists the objects that a page needs, and remembers their sizes.
fn objects_of(page: QPdfDictionary, sizes: &mut HashMap<ObjectId, u64>) -> HashSet<ObjectId> {
    let mut found = HashSet::from([id_of(&page)]);
    let mut open: Vec<QPdfObject> = vec![page.into()];
    while let Some(object) = open.pop() {
        if object.is_indirect() {
            sizes
                .entry(id_of(&object))
                .or_insert_with(|| size_of(&object));
        }
        let inside: Vec<QPdfObject> = match object.get_type() {
            QPdfObjectType::Array => QPdfArray::from(object).iter().collect(),
            QPdfObjectType::Dictionary => values(&object.into()),
            QPdfObjectType::Stream => values(&QPdfStream::from(object).get_dictionary()),
            _ => continue,
        };
        for value in inside {
            if value.is_indirect() && (is_page(&value) || !found.insert(id_of(&value))) {
                continue;
            }
            open.push(value);
        }
    }
    found
}

fn values(from: &QPdfDictionary) -> Vec<QPdfObject> {
    let keys = from.keys();
    keys.iter().filter_map(|key| from.get(key)).collect()
}

fn is_page(object: &QPdfObject) -> bool {
    object.get_type() == QPdfObjectType::Dictionary
        && matches!(
            name(&object.clone().into(), "/Type").as_str(),
            "/Page" | "/Pages"
        )
}

fn size_of(object: &QPdfObject) -> u64 {
    if object.get_type() != QPdfObjectType::Stream {
        // Written small, together with others.
        return AROUND;
    }
    let length = QPdfStream::from(object.clone())
        .get_dictionary()
        .get("/Length");
    let length = length.map_or(0, |length| QPdfScalar::from(length).as_i64());
    u64::try_from(length).unwrap_or_default() + 5 * AROUND
}
