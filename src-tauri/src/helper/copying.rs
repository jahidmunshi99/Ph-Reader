//! Copies pages from one document to the end of another, with their links, form fields and layers.

use std::collections::HashMap;

use qpdf::{QPdf, QPdfArray, QPdfDictionary, QPdfObject, QPdfObjectLike, QPdfObjectType};

use super::outline::{Places, copy_place};
use super::reading::{ObjectId, array, dictionary, id_of, name};
use super::{Failure, Problem, fields, pages};

/// Copies an object with everything it names. Pages it names are left out.
pub(super) fn bring(to: &QPdf, object: QPdfObject) -> QPdfObject {
    let object = if object.is_indirect() {
        object
    } else {
        object.into_indirect()
    };
    to.copy_from_foreign(&object)
}

/// A document that gives pages to another one.
pub(super) struct Copying {
    from: QPdf,
    places: Places,
    copies: Vec<Copy>,
}

/// A page that was copied.
struct Copy {
    old: ObjectId,
    page: QPdfDictionary,
    /// The links to pages of the same document: their place on the page, and where they lead.
    links: Vec<(usize, QPdfArray)>,
}

impl Copying {
    /// Begins with a document that nothing else changes meanwhile.
    pub fn new(from: QPdf) -> Self {
        let places = Places::of(&from);
        Self {
            from,
            places,
            copies: Vec::new(),
        }
    }

    /// The document.
    pub fn from(&self) -> &QPdf {
        &self.from
    }

    /// The copies by the numbers of the old pages.
    pub fn copied(&self) -> HashMap<ObjectId, QPdfDictionary> {
        let copies = self.copies.iter().rev();
        copies
            .map(|copy| {
                (
                    copy.old,
                    QPdfDictionary::from(copy.page.as_object().clone()),
                )
            })
            .collect()
    }

    /// The first page that was copied.
    pub fn first(&self) -> Option<&QPdfDictionary> {
        self.copies.first().map(|copy| &copy.page)
    }

    /// Adds a page of the document to the end of `to` and gives the new page.
    pub fn add(&mut self, to: &QPdf, page: &QPdfDictionary) -> Result<QPdfDictionary, Failure> {
        // They point into lists of the whole document, which do not come along.
        for key in ["/B", "/StructParents", "/Tabs"] {
            page.remove(key);
        }
        let mut links = Vec::new();
        if let Some(old) = array(page, "/Annots") {
            // A page that is copied twice needs two lists.
            let list = self.from.new_array_from(old.iter());
            page.set("/Annots", &list);
            for (at, item) in old.iter().enumerate() {
                if item.get_type() != QPdfObjectType::Dictionary {
                    continue;
                }
                let item = QPdfDictionary::from(item);
                item.remove("/StructParent");
                if name(&item, "/Subtype") == "/Link"
                    && let Some(place) = self.places.target(&item)
                {
                    links.push((at, place));
                }
            }
        }
        to.add_page(page, false)
            .map_err(|error| pages::damaged(&error))?;
        let last = to
            .get_num_pages()
            .map_err(|error| pages::damaged(&error))?
            .checked_sub(1);
        let copy = last
            .and_then(|last| to.get_page(last))
            .ok_or_else(|| Failure::new(Problem::Unreadable, "the new page is not there"))?;
        let same = QPdfDictionary::from(copy.as_object().clone());
        self.copies.push(Copy {
            old: id_of(page),
            page: copy,
            links,
        });
        Ok(same)
    }

    /// Joins the copied pages with the rest, after the last one was added.
    pub fn finish(&self, to: &QPdf) -> Result<(), Failure> {
        self.join(to, &self.copied())?;
        adopt_layers(to, &self.from);
        Ok(())
    }

    /// As [`Self::finish`], when `to` is another reading of the same file. Links of the copies lead to
    /// the pages that were there before. The layers are there already.
    pub fn finish_copies(&self, to: &QPdf) -> Result<(), Failure> {
        let (old, new) = (pages::all(&self.from)?, pages::all(to)?);
        let same = old.iter().map(id_of).zip(new).collect();
        self.join(to, &same)
    }

    /// Lets the links of the copies lead to pages in `to`, by the numbers of the old pages, and joins
    /// their form fields.
    fn join(&self, to: &QPdf, copied: &HashMap<ObjectId, QPdfDictionary>) -> Result<(), Failure> {
        for copy in &self.copies {
            let Some(mut list) = array(&copy.page, "/Annots") else {
                continue;
            };
            for (at, place) in copy.links.iter().rev() {
                let link = list
                    .get(*at)
                    .filter(|link| link.get_type() == QPdfObjectType::Dictionary);
                match (link, copy_place(to, place, copied)) {
                    (Some(link), Some(place)) => {
                        let link = QPdfDictionary::from(link);
                        link.remove("/A");
                        link.set("/Dest", &place);
                    }
                    // Its page is not here.
                    _ => list.remove(*at),
                }
            }
        }
        let pages: Vec<_> = self.copies.iter().map(|copy| &copy.page).collect();
        fields::adopt(to, &self.from, &pages);
        Ok(())
    }
}

/// Adds the layers of a document, so that hidden ones stay hidden.
fn adopt_layers(to: &QPdf, from: &QPdf) {
    let layers_of = |pdf: &QPdf| {
        pdf.get_root()
            .and_then(|root| dictionary(&root, "/OCProperties"))
    };
    let (Some(layers), Some(root)) = (layers_of(from), to.get_root()) else {
        return;
    };
    let brought = bring(to, layers.into());
    if brought.get_type() != QPdfObjectType::Dictionary {
        return;
    }
    let brought = QPdfDictionary::from(brought);
    let Some(own) = layers_of(to) else {
        root.set("/OCProperties", &brought);
        return;
    };
    join_lists(&own, &brought, "/OCGs");
    if let (Some(own), Some(brought)) = (dictionary(&own, "/D"), dictionary(&brought, "/D")) {
        for key in ["/ON", "/OFF", "/Order", "/Locked", "/RBGroups"] {
            join_lists(&own, &brought, key);
        }
    }
}

fn join_lists(own: &QPdfDictionary, more: &QPdfDictionary, key: &str) {
    match (array(own, key), array(more, key)) {
        (Some(own), Some(more)) => {
            for item in more.iter() {
                own.push(item);
            }
        }
        (None, Some(more)) => own.set(key, &more),
        _ => {}
    }
}
