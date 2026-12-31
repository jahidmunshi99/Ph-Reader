//! Takes words out of pages so that others can stand in their place. Unlike a redaction it leaves
//! everything else as it is: pictures, lines, and whatever else the file says about the page.

use std::rc::Rc;

use qpdf::{
    QPdf, QPdfArray, QPdfDictionary, QPdfObject, QPdfObjectLike, QPdfObjectType, QPdfStream,
};
use serde::{Deserialize, Serialize};

use super::super::Failure;
use super::super::objects::PART;
use super::super::writing::wrong;
use super::letters::Letters;
use super::shapes::Area;
use super::walking::{Walk, data_of};
use super::{Trouble, resources_of};

/// What is in an area of a page.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Words {
    /// Words that can be replaced.
    Seen,
    /// Words that lie over a picture of them and are not seen themselves, as in recognized scans.
    Unseen,
    /// Nothing that can be taken out here, for example because its font does not say where the letters
    /// are.
    None,
}

/// The letters that were in an area.
#[derive(Clone, Default)]
pub(in super::super) struct Old {
    /// How many, without spaces.
    pub letters: usize,
    /// Whether any of them was seen.
    pub is_seen: bool,
    /// The font of the first one, and how its letters are written.
    pub font: Option<(QPdfObject, Rc<Letters>)>,
}

/// Looks at the words in an area. The document must not be written afterwards.
pub(in super::super) fn find(
    pdf: &QPdf,
    page: &QPdfDictionary,
    area: Area,
) -> Result<Words, Failure> {
    check(&[area])?;
    let found = replace(pdf, page, vec![area]).unwrap_or_default();
    Ok(match found.first() {
        Some(old) if old.is_seen => Words::Seen,
        Some(old) if old.letters > 0 => Words::Unseen,
        _ => Words::None,
    })
}

/// Takes the words in some areas out of a page, and says what they were. Fails when there are none in
/// one of them.
pub(in super::super) fn take_out(
    pdf: &QPdf,
    page: &QPdfDictionary,
    areas: Vec<Area>,
) -> Result<Vec<Old>, Failure> {
    if areas.is_empty() {
        return Ok(Vec::new());
    }
    check(&areas)?;
    let found = replace(pdf, page, areas).map_err(|Trouble| wrong("the page cannot be read"))?;
    if found.iter().any(|old| old.letters == 0) {
        return Err(wrong("the words are not on the page"));
    }
    Ok(found)
}

fn check(areas: &[Area]) -> Result<(), Failure> {
    let is_right =
        |[left, bottom, right, top]: &Area| left.is_finite() && left < right && bottom < top;
    if areas.iter().all(is_right) {
        Ok(())
    } else {
        Err(wrong("an area has no space"))
    }
}

fn replace(pdf: &QPdf, page: &QPdfDictionary, areas: Vec<Area>) -> Result<Vec<Old>, Trouble> {
    let mut walk = Walk::new(pdf, None, false);
    walk.words = Some(vec![Old::default(); areas.len()]);
    let parts = pdf.new_array();
    let mut run = Vec::new();
    // What PhReader put around the content or on all pages stays, so that it can be changed later.
    for part in parts_of(page).into_iter().map(Some).chain([None]) {
        if let Some(part) = &part
            && !is_marked(part)
        {
            run.push(part.clone());
            continue;
        }
        let mut content = Vec::new();
        for part in &run {
            content.extend(data_of(&QPdfStream::from(part.clone()))?);
            // A word does not go on in the next part.
            content.push(b'\n');
        }
        let new = walk.page(&content, resources_of(pdf, page), areas.clone())?;
        if new.is_changed {
            parts.push(pdf.new_stream(new.content).into_indirect());
            page.set("/Resources", &new.resources);
        } else {
            for part in &run {
                parts.push(part);
            }
        }
        run.clear();
        if let Some(part) = part {
            parts.push(&part);
        }
    }
    page.set("/Contents", &parts);
    Ok(walk.words.unwrap_or_default())
}

fn parts_of(page: &QPdfDictionary) -> Vec<QPdfObject> {
    let Some(content) = page.get("/Contents") else {
        return Vec::new();
    };
    let parts = match content.get_type() {
        QPdfObjectType::Array => QPdfArray::from(content).iter().collect(),
        _ => vec![content],
    };
    let is_stream = |part: &QPdfObject| part.get_type() == QPdfObjectType::Stream;
    parts.into_iter().filter(is_stream).collect()
}

fn is_marked(part: &QPdfObject) -> bool {
    QPdfStream::from(part.clone()).get_dictionary().has(PART)
}
