//! Adds, removes, turns and moves pages of a document in memory.
//!
//! A page has a lasting number: its place in the file as it was opened, or a number after the last
//! page when it was added. So all other changes can be made before the pages are put in their order.

use std::collections::{HashMap, HashSet};
use std::hash::{DefaultHasher, Hash, Hasher};

use qpdf::{QPdf, QPdfDictionary, QPdfObject, QPdfObjectLike, QPdfScalar};
use serde::{Deserialize, Serialize};

use super::copying::Copying;
use super::reading::{DEEPEST, ObjectId, array, dictionary, id_of, inherited, list, turns_of};
use super::writing::{numbers as new_numbers, wrong};
use super::{Changes, Failure, Problem, describe, fields, open, outline};

/// The longest side of a page in points that all programs can show.
const LONGEST_SIDE: f64 = 14_400.0;

/// A page that was added.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", tag = "type")]
pub enum Added {
    /// An empty one.
    Blank {
        /// In points.
        width: f64,
        /// In points.
        height: f64,
    },
    /// One of another file.
    Page {
        /// Its place in [`Changes::files`].
        file: usize,
        /// Its number there, from 1.
        page: u32,
    },
}

/// A page in the new order.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Placed {
    /// Its lasting number, from 1.
    pub page: u32,
    /// Quarter turns to the right, besides those that it has in its file.
    pub turns: u32,
}

/// What a page shows, to compare it with the one that was written.
#[derive(Debug, Clone, PartialEq)]
pub(super) struct Look {
    drawn: u64,
    space: Vec<f64>,
    turns: u32,
}

impl Look {
    pub fn of(page: &QPdfDictionary) -> Self {
        let mut drawn = DefaultHasher::new();
        // A page with damaged content is copied as it is, so it is damaged in both.
        // Without content qpdf gives no address, which must not be read.
        if let Ok(content) = page.get_page_content_data()
            && !content.is_empty()
        {
            content.hash(&mut drawn);
        }
        let space = inherited(page, "/MediaBox").map(Into::into);
        Self {
            drawn: drawn.finish(),
            space: space.map_or_else(Vec::new, |space| list(&space)),
            turns: turns_of(page),
        }
    }
}

/// Fails when the pages of a file do not look as they should.
pub(super) fn check(written: &QPdf, expected: &[Look]) -> Result<(), Failure> {
    let found: Vec<_> = all(written)?.iter().map(Look::of).collect();
    if found == expected {
        Ok(())
    } else {
        Err(Failure::new(Problem::NotValid, "the pages differ"))
    }
}

/// Gives every page.
pub(super) fn all(pdf: &QPdf) -> Result<Vec<QPdfDictionary>, Failure> {
    pdf.get_pages()
        .map_err(|error| Failure::new(Problem::Unreadable, describe(&error)))
}

pub(super) fn damaged(error: &qpdf::QPdfError) -> Failure {
    Failure::new(Problem::Unreadable, describe(error))
}

/// Puts all added pages after the last one, where they have their lasting numbers.
pub(super) fn add(pdf: &QPdf, changes: &Changes) -> Result<(), Failure> {
    if changes.added.is_empty() {
        return Ok(());
    }
    let order = changes.order.iter().flatten();
    let used: HashSet<u32> = order.map(|placed| placed.page).collect();
    let first = pdf.get_num_pages().map_err(|error| damaged(&error))? + 1;
    let mut files: HashMap<usize, (Copying, Vec<QPdfDictionary>)> = HashMap::new();
    for (number, added) in (first..).zip(&changes.added) {
        match added {
            // One that was taken away again only keeps its number.
            _ if !used.contains(&number) => add_blank(pdf, 1.0, 1.0)?,
            Added::Blank { width, height } => {
                let sides = 1.0..=LONGEST_SIDE;
                if !sides.contains(width) || !sides.contains(height) {
                    return Err(wrong("no page can have this size"));
                }
                add_blank(pdf, *width, *height)?;
            }
            Added::Page { file, page } => {
                if !files.contains_key(file) {
                    let input = changes.files.get(*file);
                    let from = open(input.ok_or_else(|| wrong("the file is not named"))?)?;
                    let pages = all(&from)?;
                    files.insert(*file, (Copying::new(from), pages));
                }
                let Some((copying, pages)) = files.get_mut(file) else {
                    continue;
                };
                let page = page.checked_sub(1).and_then(|at| pages.get(at as usize));
                let page = page.ok_or_else(|| wrong("the page is not in the other file"))?;
                copying.add(pdf, page)?;
            }
        }
    }
    let mut files: Vec<_> = files.into_iter().collect();
    files.sort_by_key(|(file, _)| *file);
    for (_, (copying, _)) in files {
        copying.finish(pdf)?;
    }
    Ok(())
}

fn add_blank(pdf: &QPdf, width: f64, height: f64) -> Result<(), Failure> {
    let page = pdf.new_dictionary();
    page.set("/Type", pdf.new_name("/Page"));
    page.set("/MediaBox", new_numbers(pdf, &[0.0, 0.0, width, height]));
    page.set("/Resources", pdf.new_dictionary());
    pdf.add_page(page.into_indirect(), false)
        .map_err(|error| damaged(&error))
}

/// Puts the pages in an order and turns them. Those that are not named are taken out of the file with
/// everything that belongs only to them. Gives how each page must look in the new file.
pub(super) fn arrange(pdf: &QPdf, order: &[Placed]) -> Result<Vec<Look>, Failure> {
    let pages = all(pdf)?;
    let mut kept = HashSet::new();
    let mut looks = Vec::new();
    let mut chosen = Vec::new();
    for placed in order {
        let page = placed.page.checked_sub(1);
        let page = page.and_then(|at| pages.get(at as usize));
        let page = page.ok_or_else(|| wrong("the page is not in the file"))?;
        if !kept.insert(placed.page) {
            return Err(wrong("a page is there twice"));
        }
        let mut look = Look::of(page);
        look.turns = (look.turns + placed.turns % 4) % 4;
        if !placed.turns.is_multiple_of(4) {
            let angle = i64::from(look.turns) * 90;
            page.set("/Rotate", pdf.new_integer(angle));
        }
        looks.push(look);
        chosen.push(page);
    }
    if chosen.is_empty() {
        return Err(wrong("a file needs a page"));
    }
    if order.len() == pages.len() && (1..).zip(order).all(|(at, placed)| at == placed.page) {
        return Ok(looks);
    }

    let labels = read_labels(pdf);
    for page in pages.iter().rev() {
        pdf.remove_page(page).map_err(|error| damaged(&error))?;
    }
    for page in &chosen {
        pdf.add_page(page, false).map_err(|error| damaged(&error))?;
    }
    if let Some(labels) = labels {
        write_labels(pdf, &labels, order);
    }
    let gone: Vec<_> = (1..)
        .zip(&pages)
        .filter(|(number, _)| !kept.contains(number))
        .map(|(_, page)| page)
        .collect();
    if !gone.is_empty() {
        forget(pdf, &gone)?;
    }
    Ok(looks)
}

/// Makes sure that nothing of removed pages stays in the file because something else names them.
fn forget(pdf: &QPdf, gone: &[&QPdfDictionary]) -> Result<(), Failure> {
    let ids: HashSet<ObjectId> = gone.iter().map(|page| id_of(*page)).collect();
    fields::forget(pdf, gone);
    outline::forget(pdf, &ids);
    let mut lost: Vec<ObjectId> = Vec::new();
    for page in gone {
        let annotations = array(page, "/Annots");
        for item in annotations.iter().flat_map(|list| list.iter()) {
            if item.is_indirect() {
                lost.push(id_of(&item));
            }
        }
    }
    // An annotation can be on two pages in a damaged file.
    for page in all(pdf)? {
        let annotations = array(&page, "/Annots");
        for item in annotations.iter().flat_map(|list| list.iter()) {
            lost.retain(|id| *id != id_of(&item));
        }
    }
    for (id, generation) in lost.into_iter().chain(ids) {
        pdf.replace_object(id, generation, pdf.new_null())
            .map_err(|error| damaged(&error))?;
    }
    Ok(())
}

/// The names of pages, such as "iv", as the file has them: the first page of each group from 0, and
/// how it counts.
fn read_labels(pdf: &QPdf) -> Option<Vec<(i64, QPdfDictionary)>> {
    fn read(node: &QPdfDictionary, depth: usize, found: &mut Vec<(i64, QPdfDictionary)>) {
        let Some(items) = array(node, "/Nums") else {
            let kids = array(node, "/Kids").filter(|_| depth < DEEPEST);
            for kid in kids.iter().flat_map(|kids| kids.iter()) {
                if kid.get_type() == qpdf::QPdfObjectType::Dictionary {
                    read(&kid.into(), depth + 1, found);
                }
            }
            return;
        };
        for at in (0..items.len()).step_by(2) {
            if let (Some(first), Some(label)) = (items.get(at), items.get(at + 1))
                && first.get_type() == qpdf::QPdfObjectType::Integer
                && label.get_type() == qpdf::QPdfObjectType::Dictionary
            {
                found.push((QPdfScalar::from(first).as_i64(), label.into()));
            }
        }
    }
    let mut found = Vec::new();
    read(&dictionary(&pdf.get_root()?, "/PageLabels")?, 0, &mut found);
    found.sort_by_key(|(first, _)| *first);
    Some(found)
}

/// Gives every page the name that it had. Added pages are counted by their place.
fn write_labels(pdf: &QPdf, labels: &[(i64, QPdfDictionary)], order: &[Placed]) {
    let start_of = |label: &QPdfDictionary| {
        let start = label.get("/St").map(QPdfScalar::from);
        start.map_or(1, |start| start.as_i64())
    };
    let items = pdf.new_array();
    // How the group counts, and the number of the page before.
    let mut last: Option<(Option<usize>, i64)> = None;
    for (place, placed) in (0_i64..).zip(order) {
        let at = i64::from(placed.page) - 1;
        let group = labels.iter().rposition(|(first, _)| *first <= at);
        let found = group.and_then(|group| labels.get(group));
        let number = found.map_or(place + 1, |(first, label)| start_of(label) + at - first);
        if last != Some((group, number - 1)) {
            let label = pdf.new_dictionary();
            match found {
                Some((_, from)) => {
                    for key in ["/S", "/P"] {
                        if let Some(value) = from.get(key) {
                            label.set(key, value);
                        }
                    }
                }
                None => label.set("/S", pdf.new_name("/D")),
            }
            label.set("/St", pdf.new_integer(number));
            items.push(pdf.new_integer(place));
            items.push(&label);
        }
        last = Some((group, number));
    }
    if let Some(root) = pdf.get_root() {
        let tree = pdf.new_dictionary();
        tree.set("/Nums", &items);
        root.set("/PageLabels", QPdfObject::from(tree));
    }
}
