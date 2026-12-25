//! Makes a new document from pictures or words that the person chose. The interface decides where they
//! are on the pages, as for objects that are added to a document.

use qpdf::QPdf;
use serde::{Deserialize, Serialize};

use super::marks::Mark;
use super::writing::wrong;
use super::{Failure, Picture, objects, pages};

/// The most pages of a new document.
const MOST_PAGES: usize = 10_000;

/// An empty page of a new document.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct NewPage {
    /// In points.
    pub width: f64,
    /// In points.
    pub height: f64,
}

/// Makes the document in memory.
pub(super) fn make(
    sizes: &[NewPage],
    objects: &[Mark],
    pictures: &[Picture],
) -> Result<QPdf, Failure> {
    if sizes.is_empty() || sizes.len() > MOST_PAGES {
        return Err(wrong("wrong number of pages"));
    }
    let pdf = QPdf::empty();
    for NewPage { width, height } in sizes {
        pages::add_blank(&pdf, *width, *height)?;
    }
    objects::add(&pdf, objects, pictures)?;
    Ok(pdf)
}
