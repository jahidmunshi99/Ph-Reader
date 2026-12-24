//! Adds, removes, turns and moves pages of a document in memory.
//!
//! A page has a lasting number: its place in the file as it was opened, or a number after the last
//! page when it was added. So all other changes can be made before the pages are put in their order.

use std::collections::{HashMap, HashSet};
use std::hash::{DefaultHasher, Hash, Hasher};

use qpdf::{QPdf, QPdfDictionary, QPdfObject, QPdfObjectLike, QPdfObjectType, QPdfScalar};
use serde::{Deserialize, Serialize};

use super::copying::Copying;
use super::marks::Rect;
use super::reading::{
    DEEPEST, Entry, ObjectId, array, dictionary, entries, id_of, inherited, list, turns_of,
};
use super::writing::{numbers as new_numbers, wrong};
use super::{
    Changes, Failure, Input, Problem, describe, fields, forms, open, outline, stamps, writing,
};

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
    /// Another one like a page of the document as it was opened.
    Copy {
        /// Its number, from 1.
        page: u32,
        /// The marks of the file that the copy does not get, by [`super::marks::Mark::id`].
        #[serde(default)]
        without: Vec<String>,
    },
}

/// A page in the new order.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Placed {
    /// Its lasting number, from 1.
    pub page: u32,
    /// Quarter turns to the right, besides those that it has in its file.
    pub turns: u32,
    /// The part of it that is shown, in its own units, when it is another one than in its file.
    #[serde(default)]
    pub crop: Option<Rect>,
}

/// What a page shows, to compare it with the one that was written.
#[derive(Debug, Clone, PartialEq)]
pub(super) struct Look {
    drawn: u64,
    space: Vec<f64>,
    shown: Rect,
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
        Self {
            drawn: drawn.finish(),
            space: box_of(page, "/MediaBox").map_or_else(Vec::new, Vec::from),
            shown: shown(page),
            turns: turns_of(page),
        }
    }
}

/// The size of a page that does not say one.
const LETTER: Rect = [0.0, 0.0, 612.0, 792.0];
/// The shortest side of what is shown of a page, in points.
const SHORTEST_SIDE: f64 = 1.0;

/// Reads a box of a page, with its lower left corner first.
fn box_of(page: &QPdfDictionary, key: &str) -> Option<Rect> {
    let value = inherited(page, key).filter(|value| value.get_type() == QPdfObjectType::Array)?;
    let [x1, y1, x2, y2] = list(&value.into()).try_into().ok()?;
    let sorted = [x1.min(x2), y1.min(y2), x1.max(x2), y1.max(y2)];
    has_space(sorted).then_some(sorted)
}

fn has_space([left, bottom, right, top]: Rect) -> bool {
    right > left && top > bottom
}

/// The whole space of a page.
pub(super) fn whole(page: &QPdfDictionary) -> Rect {
    box_of(page, "/MediaBox").unwrap_or(LETTER)
}

/// What is shown of a page: its crop box as far as it is on the page.
pub(super) fn shown(page: &QPdfDictionary) -> Rect {
    let whole = whole(page);
    let crop = box_of(page, "/CropBox").map(|crop| common(whole, crop));
    crop.filter(|crop| has_space(*crop)).unwrap_or(whole)
}

fn common(a: Rect, b: Rect) -> Rect {
    [
        a[0].max(b[0]),
        a[1].max(b[1]),
        a[2].min(b[2]),
        a[3].min(b[3]),
    ]
}

/// Shows only a part of a page. What is outside stays in the file.
fn crop(pdf: &QPdf, page: &QPdfDictionary, wanted: Rect) -> Result<(), Failure> {
    let [left, bottom, right, top] = common(whole(page), wanted);
    // Also false for something that is not a number.
    if right - left >= SHORTEST_SIDE && top - bottom >= SHORTEST_SIDE {
        page.set("/CropBox", new_numbers(pdf, &[left, bottom, right, top]));
        Ok(())
    } else {
        Err(wrong("nothing of the page would be shown"))
    }
}

/// Gives how all pages look.
pub(super) fn looks(pdf: &QPdf) -> Result<Vec<Look>, Failure> {
    Ok(all(pdf)?.iter().map(Look::of).collect())
}

/// Fails when the pages of a file do not look as they should.
pub(super) fn check(written: &QPdf, expected: &[Look]) -> Result<(), Failure> {
    if looks(written)? == expected {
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
pub(super) fn add(pdf: &QPdf, input: &Input, changes: &Changes) -> Result<(), Failure> {
    if changes.added.is_empty() {
        return Ok(());
    }
    let order = changes.order.iter().flatten();
    let used: HashSet<u32> = order.map(|placed| placed.page).collect();
    let own = all(pdf)?;
    let first = pdf.get_num_pages().map_err(|error| damaged(&error))? + 1;
    let mut copies: Vec<Original> = Vec::new();
    let mut unwanted = Vec::new();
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
                    // What PhReader added to that file cannot be changed in this one.
                    stamps::settle(&from)?;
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
            Added::Copy { page, without } => {
                let at = page.checked_sub(1).map(|at| at as usize);
                let old = at.and_then(|at| Some((at, own.get(at)?)));
                let (at, old) = old.ok_or_else(|| wrong("the page is not in the file"))?;
                // Copies of one page must not share its marks and fields, so each comes from another
                // reading of the file.
                let place = copies.iter().position(|from| !from.used.contains(&at));
                let place = place.unwrap_or(copies.len());
                if place == copies.len() {
                    copies.push(Original::read(input, changes)?);
                }
                if let Some(from) = copies.get_mut(place) {
                    let (new, gone) = from.copy(pdf, at, without)?;
                    share_content(&new, old);
                    unwanted.extend(gone);
                }
            }
        }
    }
    for from in copies {
        from.copying.finish_copies(pdf)?;
    }
    writing::remove(pdf, &unwanted)?;
    let mut files: Vec<_> = files.into_iter().collect();
    files.sort_by_key(|(file, _)| *file);
    for (_, (copying, _)) in files {
        copying.finish(pdf)?;
    }
    Ok(())
}

/// The document as it was opened, for copies of its pages.
struct Original {
    copying: Copying,
    pages: Vec<QPdfDictionary>,
    marks: Vec<Entry>,
    /// The pages that were copied, from 0.
    used: HashSet<usize>,
}

impl Original {
    fn read(input: &Input, changes: &Changes) -> Result<Self, Failure> {
        let from = open(input)?;
        // A copy holds what the fields of its page hold now.
        forms::fill(&from, &changes.fields)?;
        Ok(Self {
            pages: all(&from)?,
            marks: entries(&from)?,
            copying: Copying::new(from),
            used: HashSet::new(),
        })
    }

    /// Adds a page to the end of `to`. Gives it with those of its marks that it should not have.
    fn copy(
        &mut self,
        to: &QPdf,
        at: usize,
        without: &[String],
    ) -> Result<(QPdfDictionary, Vec<ObjectId>), Failure> {
        let page = self.pages.get(at);
        let page = page.ok_or_else(|| wrong("the page is not in the file"))?;
        self.used.insert(at);
        let is_unwanted = |item: QPdfObject| {
            let id = id_of(&item);
            let mark = self.marks.iter().find(|mark| mark.object == id);
            mark.is_some_and(|mark| without.contains(&mark.id))
        };
        let list = array(page, "/Annots");
        let places = list.iter().flat_map(|list| list.iter());
        let places: Vec<_> = places.map(is_unwanted).collect();
        let new = self.copying.add(to, page)?;
        let list = array(&new, "/Annots");
        let copies = list.iter().flat_map(|list| list.iter());
        let gone = copies.zip(places).filter(|(_, is_gone)| *is_gone);
        let gone = gone.map(|(item, _)| id_of(&item)).collect();
        Ok((new, gone))
    }
}

/// Lets a copy use the content of the page that it is like, so that the file does not get larger.
fn share_content(copy: &QPdfDictionary, old: &QPdfDictionary) {
    for key in ["/Contents", "/Resources"] {
        match inherited(old, key) {
            Some(value) => copy.set(key, value),
            None => copy.remove(key),
        }
    }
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
        if !placed.turns.is_multiple_of(4) {
            let turns = (turns_of(page) + placed.turns % 4) % 4;
            page.set("/Rotate", pdf.new_integer(i64::from(turns) * 90));
        }
        if let Some(wanted) = placed.crop {
            crop(pdf, page, wanted)?;
        }
        looks.push(Look::of(page));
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
                if kid.get_type() == QPdfObjectType::Dictionary {
                    read(&kid.into(), depth + 1, found);
                }
            }
            return;
        };
        for at in (0..items.len()).step_by(2) {
            if let (Some(first), Some(label)) = (items.get(at), items.get(at + 1))
                && first.get_type() == QPdfObjectType::Integer
                && label.get_type() == QPdfObjectType::Dictionary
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
