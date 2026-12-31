//! Takes parts of pages out of a document for good: the letters, pixels and lines in some areas, and
//! what repeats them elsewhere in the file. A black box is drawn there afterwards, but the file does
//! not hold anything below it.
//!
//! Some pages cannot be taken apart here, for example because a picture is compressed in a way that
//! qpdf does not read. Nothing is written then. The interface can give such a page as a picture.

mod content;
mod images;
mod layers;
mod letters;
mod replacing;
mod shapes;
mod walking;
mod widths;

use std::collections::{BTreeSet, HashMap, HashSet};

use qpdf::{QPdf, QPdfArray, QPdfDictionary, QPdfObject, QPdfObjectLike, QPdfObjectType};
use serde::{Deserialize, Serialize};

use super::marks::Rect;
use super::reading::{ObjectId, array, dictionary, id_of, inherited, name, numbers};
use super::writing::wrong;
use super::{Failure, Picture, Problem, fields, objects, pages, writing};
use layers::Layers;
use shapes::{Area, Matrix, meet};
use walking::Walk;

pub use replacing::Words;
pub(super) use replacing::{Old, find, take_out};

/// The most areas in one document.
const MOST_AREAS: usize = 10_000;
/// The largest coordinate of a page.
const FARTHEST: f64 = 1_000_000.0;
/// How far inside an area nothing may be found afterwards. Numbers are rounded when they are written.
const TOLERANCE: f64 = 0.05;
/// How deep the structure of a document can be.
const DEEPEST: usize = 200;

/// A part of a page that is taken out.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Place {
    /// The page in the new file, from 1.
    pub page: u32,
    /// Left, bottom, right and top in the units of the page.
    pub rect: Rect,
}

/// A page that becomes a picture of itself.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Flat {
    /// The page in the new file, from 1.
    pub page: u32,
    /// The name of its picture, which shows the page as it is without its own turn.
    pub image: String,
}

/// What is taken out of a document.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Redaction {
    /// The areas.
    pub places: Vec<Place>,
    /// Pages that are replaced by a picture before the areas are taken out of it.
    #[serde(default)]
    pub flat: Vec<Flat>,
    /// Whether notes and markers in the areas go too. Words, stamps, links and fields always do.
    pub removes_comments: bool,
    /// Whether the title, author and other words about the document go.
    pub removes_metadata: bool,
    /// Whether hidden layers and letters that nobody sees go from all pages.
    pub removes_hidden: bool,
}

/// What was taken out.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Removed {
    /// Letters, with spaces.
    pub letters: u32,
    /// Pictures that lost a part.
    pub pictures: u32,
    /// Lines and shapes that lost a part.
    pub drawings: u32,
    /// Comments, links and fields.
    pub annotations: u32,
    /// Pages that still show a picture of which a part was taken out on another page.
    pub same_picture_on: Vec<u32>,
}

/// What came of it.
pub(super) enum Outcome {
    Done(Removed),
    /// These pages have to be given as pictures.
    NeedsPictures(Vec<u32>),
}

/// Content that cannot be taken apart here.
#[derive(Debug, Clone, Copy)]
struct Trouble;

impl From<content::Damaged> for Trouble {
    fn from(_: content::Damaged) -> Self {
        Self
    }
}

/// Takes everything out in memory. When it needs pictures the document is not whole any more and must
/// not be written.
pub(super) fn apply(
    pdf: &QPdf,
    redaction: &Redaction,
    pictures: &[Picture],
) -> Result<Outcome, Failure> {
    let pages = pages::all(pdf)?;
    let places = by_page(redaction, pages.len())?;
    for flat in &redaction.flat {
        flatten(pdf, page_at(&pages, flat.page)?, &flat.image, pictures)?;
    }
    let layers = redaction.removes_hidden.then(|| Layers::of(pdf));
    let mut walk = Walk::new(pdf, layers.as_ref(), false);
    let mut troubled = Vec::new();
    let mut shown: Vec<(u32, HashSet<ObjectId>)> = Vec::new();
    own_resources(pdf, &pages);
    for (number, page) in (1..).zip(&pages) {
        let areas = places.get(&number).cloned().unwrap_or_default();
        let is_wanted = !areas.is_empty() || layers.is_some();
        if rewrite(&mut walk, page, areas).is_err() && is_wanted {
            troubled.push(number);
        }
        shown.push((number, std::mem::take(&mut walk.kept)));
    }
    if !troubled.is_empty() {
        return Ok(Outcome::NeedsPictures(troubled));
    }
    let mut removed = std::mem::take(&mut walk.removed);
    removed.same_picture_on = shown
        .iter()
        .filter(|(_, pictures)| !pictures.is_disjoint(&walk.cleaned))
        .map(|(number, _)| *number)
        .collect();

    let marked: Vec<_> = (1..)
        .zip(&pages)
        .filter(|(number, _)| places.contains_key(number))
        .collect();
    removed.annotations = remove_annotations(pdf, &marked, &places, redaction, layers.as_ref())?;
    for (_, page) in &marked {
        // A small picture of the page, and notes of the program that made it.
        for key in ["/Thumb", "/PieceInfo", "/Metadata"] {
            page.remove(key);
        }
    }
    let ids = marked.iter().map(|(_, page)| id_of(*page)).collect();
    clean_document(pdf, &pages, &ids, redaction);
    Ok(Outcome::Done(removed))
}

/// Looks again at the file that was written. Fails when something is still in the areas.
pub(super) fn check(written: &QPdf, redaction: &Redaction) -> Result<(), Failure> {
    let pages = pages::all(written)?;
    let places = by_page(redaction, pages.len())?;
    let left = |detail: &str| Err(Failure::new(Problem::NotValid, detail));
    let layers = redaction.removes_hidden.then(|| Layers::of(written));
    let mut walk = Walk::new(written, layers.as_ref(), true);
    for (number, areas) in &places {
        let page = page_at(&pages, *number)?;
        let inner = areas.iter().map(|[l, b, r, t]| {
            let x = TOLERANCE.min((r - l) / 4.0);
            let y = TOLERANCE.min((t - b) / 4.0);
            [l + x, b + y, r - x, t - y]
        });
        let resources = resources_of(written, page);
        let content = content_of(page).map_err(|Trouble| unread())?;
        let walked = walk.page(&content, resources, inner.collect());
        if walked.is_err() {
            return left("a page cannot be read again");
        }
        let Removed {
            letters,
            pictures,
            drawings,
            ..
        } = walk.removed;
        if letters + pictures + drawings > 0 {
            return left("something is still in an area");
        }
    }
    Ok(())
}

fn unread() -> Failure {
    Failure::new(Problem::NotValid, "a page cannot be read again")
}

fn page_at(pages: &[QPdfDictionary], number: u32) -> Result<&QPdfDictionary, Failure> {
    let page = number.checked_sub(1).and_then(|at| pages.get(at as usize));
    page.ok_or_else(|| wrong("the page is not in the file"))
}

/// Sorts the areas, and rounds them to what is written.
fn by_page(redaction: &Redaction, count: usize) -> Result<HashMap<u32, Vec<Area>>, Failure> {
    if redaction.places.len() > MOST_AREAS {
        return Err(wrong("there are too many areas"));
    }
    let mut places: HashMap<u32, Vec<Area>> = HashMap::new();
    for Place { page, rect } in &redaction.places {
        let area = rect.map(|side| (side * 1000.0).round() / 1000.0);
        let is_right = area.iter().all(|side| side.abs() <= FARTHEST)
            && area[0] < area[2]
            && area[1] < area[3];
        if !is_right || *page == 0 || *page as usize > count {
            return Err(wrong("an area is not on a page"));
        }
        places.entry(*page).or_default().push(area);
    }
    Ok(places)
}

fn content_of(page: &QPdfDictionary) -> Result<Vec<u8>, Trouble> {
    if page
        .get("/Contents")
        .is_none_or(|content| content.get_type() == QPdfObjectType::Null)
    {
        return Ok(Vec::new());
    }
    let data = page.get_page_content_data().map_err(|_| Trouble)?;
    // Without content qpdf gives no address, which must not be read.
    Ok(if data.is_empty() {
        Vec::new()
    } else {
        data.as_ref().to_vec()
    })
}

fn resources_of(pdf: &QPdf, page: &QPdfDictionary) -> QPdfDictionary {
    inherited(page, "/Resources")
        .filter(|resources| resources.get_type() == QPdfObjectType::Dictionary)
        .map_or_else(|| pdf.new_dictionary(), Into::into)
}

/// Pages can share a list of resources in the group around them. What only one of them used would
/// stay in the file because of it.
fn own_resources(pdf: &QPdf, pages: &[QPdfDictionary]) {
    let mut groups = Vec::new();
    for page in pages {
        page.set("/Resources", resources_of(pdf, page));
        let mut above = dictionary(page, "/Parent");
        for _ in 0..DEEPEST {
            let Some(group) = above else { break };
            above = dictionary(&group, "/Parent");
            groups.push(group);
        }
    }
    for group in groups {
        group.remove("/Resources");
    }
}

/// Writes a page again without the areas, and with only the resources that it uses.
fn rewrite(walk: &mut Walk, page: &QPdfDictionary, areas: Vec<Area>) -> Result<(), Trouble> {
    let pdf = walk.pdf;
    let new = walk.page(&content_of(page)?, resources_of(pdf, page), areas.clone())?;
    page.set("/Resources", &new.resources);
    if areas.is_empty() && !new.is_changed {
        return Ok(());
    }
    let mut content = b"q".to_vec();
    content.extend(new.content);
    content.extend(b"\nQ\n");
    if !areas.is_empty() {
        content.extend(b"q 0 g\n");
        for [left, bottom, right, top] in areas {
            let sides = [left, bottom, right - left, top - bottom].map(content::decimal);
            content.extend(format!("{} re f\n", sides.join(" ")).bytes());
        }
        content.extend(b"Q\n");
    }
    page.set("/Contents", pdf.new_stream(content).into_indirect());
    Ok(())
}

/// Replaces everything that a page draws by a picture of it.
fn flatten(
    pdf: &QPdf,
    page: &QPdfDictionary,
    image: &str,
    pictures: &[Picture],
) -> Result<(), Failure> {
    let picture = pictures.iter().find(|picture| picture.id == image);
    let picture = picture.ok_or_else(|| wrong("the picture is missing"))?;
    let [left, bottom, right, top] =
        shown_part(page).ok_or_else(|| wrong("the page has no size"))?;
    let images = pdf.new_dictionary();
    images.set(
        "/Page",
        objects::read_picture(pdf, picture)?.into_indirect(),
    );
    let resources = pdf.new_dictionary();
    resources.set("/XObject", &images);
    page.set("/Resources", &resources);
    let sides = [right - left, top - bottom, left, bottom].map(content::decimal);
    let [width, height, x, y] = &sides;
    let content = format!("q {width} 0 0 {height} {x} {y} cm /Page Do Q");
    page.set("/Contents", pdf.new_stream(content).into_indirect());
    Ok(())
}

/// The part of a page that programs show.
fn shown_part(page: &QPdfDictionary) -> Option<Area> {
    let space = |key: &str| {
        let space = inherited(page, key).filter(|it| it.get_type() == QPdfObjectType::Array)?;
        let space = super::reading::list(&QPdfArray::from(space));
        let [a, b, c, d] = space.try_into().ok()?;
        Some([a.min(c), b.min(d), a.max(c), b.max(d)]).filter(|[l, b, r, t]| l < r && b < t)
    };
    // Letter, which programs take when it is missing.
    let whole = space("/MediaBox").unwrap_or([0.0, 0.0, 612.0, 792.0]);
    let Some(crop) = space("/CropBox") else {
        return Some(whole);
    };
    let part = [
        crop[0].max(whole[0]),
        crop[1].max(whole[1]),
        crop[2].min(whole[2]),
        crop[3].min(whole[3]),
    ];
    Some(if part[0] < part[2] && part[1] < part[3] {
        part
    } else {
        whole
    })
}

/// Takes away what lies on the areas of pages, and gives how much that was.
fn remove_annotations(
    pdf: &QPdf,
    marked: &[(u32, &QPdfDictionary)],
    places: &HashMap<u32, Vec<Area>>,
    redaction: &Redaction,
    layers: Option<&Layers>,
) -> Result<u32, Failure> {
    // Gives every annotation an object of its own.
    super::reading::entries(pdf)?;
    let mut gone = Vec::new();
    let mut widgets = Vec::new();
    let is_hidden = |item: &QPdfDictionary| {
        let layer = item.get("/OC");
        layers.is_some_and(|layers| layer.is_some_and(|layer| layers.is_hidden(&layer)))
    };
    for (number, page) in marked {
        let areas = places.get(number).map_or(&[][..], Vec::as_slice);
        let list = array(page, "/Annots");
        for item in list.iter().flat_map(|list| list.iter()) {
            if item.get_type() != QPdfObjectType::Dictionary {
                continue;
            }
            let id = id_of(&item);
            let item = QPdfDictionary::from(item);
            let kind = name(&item, "/Subtype");
            let is_note = matches!(
                kind.as_str(),
                "/Text"
                    | "/Highlight"
                    | "/Underline"
                    | "/StrikeOut"
                    | "/Squiggly"
                    | "/Popup"
                    | "/Caret"
                    | "/Ink"
                    | "/Square"
                    | "/Circle"
                    | "/Line"
                    | "/Polygon"
                    | "/PolyLine"
            );
            if (is_note && !redaction.removes_comments || !lies_on(&item, areas))
                && !is_hidden(&item)
            {
                continue;
            }
            // The window of a note goes with the note.
            if kind == "/Popup" && dictionary(&item, "/Parent").is_some() {
                continue;
            }
            gone.push(id);
            if kind == "/Widget" {
                widgets.push(item);
            }
        }
    }
    writing::remove(pdf, &gone)?;
    fields::forget_widgets(pdf, widgets);
    let gone: BTreeSet<_> = gone.into_iter().collect();
    for (id, generation) in &gone {
        // Something else can still name it.
        pdf.replace_object(*id, *generation, pdf.new_null())
            .map_err(|error| pages::damaged(&error))?;
    }
    Ok(u32::try_from(gone.len()).unwrap_or(u32::MAX))
}

/// Markers can be on some lines only, so their own parts count and not the space around them.
fn lies_on(item: &QPdfDictionary, areas: &[Area]) -> bool {
    let [x1, y1, x2, y2] = numbers(item, "/Rect").try_into().unwrap_or_default();
    let mut shapes = vec![Matrix::SAME.corners([x1.min(x2), y1.min(y2), x1.max(x2), y1.max(y2)])];
    let parts = numbers(item, "/QuadPoints");
    if parts.len() >= 8 && name(item, "/Subtype") != "/Link" {
        // The corners are above and then below, each from the left.
        shapes = parts
            .chunks_exact(8)
            .map(|q| [[q[0], q[1]], [q[2], q[3]], [q[6], q[7]], [q[4], q[5]]])
            .collect();
    }
    let inner = |[l, b, r, t]: Area| {
        let (x, y) = ((r - l) / 10.0, (t - b) / 10.0);
        [l + x, b + y, r - x, t - y]
    };
    shapes
        .iter()
        .any(|shape| areas.iter().any(|area| meet(shape, inner(*area))))
}

/// Takes out what belongs to the whole document and repeats its pages.
fn clean_document(
    pdf: &QPdf,
    pages: &[QPdfDictionary],
    marked: &HashSet<ObjectId>,
    redaction: &Redaction,
) {
    let Some(root) = pdf.get_root() else { return };
    // Another description of the whole form, with everything that was typed.
    if let Some(form) = dictionary(&root, "/AcroForm") {
        form.remove("/XFA");
    }
    if let Some(tree) = dictionary(&root, "/StructTreeRoot") {
        clean_structure(&tree, false, marked, 0);
    }
    root.remove("/PieceInfo");
    if redaction.removes_metadata {
        root.remove("/Metadata");
        for page in pages {
            page.remove("/Metadata");
            page.remove("/PieceInfo");
        }
        if let Some(trailer) = pdf.get_trailer() {
            trailer.remove("/Info");
        }
    }
    if redaction.removes_hidden {
        // What is left is seen, so there is nothing to switch on.
        root.remove("/OCProperties");
    }
}

/// Takes the words for people who cannot see out of everything that belongs to a page with areas.
/// Gives whether there was such a page.
fn clean_structure(
    element: &QPdfDictionary,
    is_around_marked: bool,
    marked: &HashSet<ObjectId>,
    depth: usize,
) -> bool {
    let page = dictionary(element, "/Pg").map(|page| marked.contains(&id_of(&page)));
    let is_marked = page.unwrap_or(is_around_marked);
    let mut has_marked = is_marked || depth >= DEEPEST;
    if depth < DEEPEST {
        let kids: Vec<QPdfObject> = match element.get("/K") {
            Some(kids) if kids.get_type() == QPdfObjectType::Array => {
                QPdfArray::from(kids).iter().collect()
            }
            Some(kid) => vec![kid],
            None => Vec::new(),
        };
        for kid in kids {
            if kid.get_type() == QPdfObjectType::Dictionary {
                has_marked |= clean_structure(&kid.into(), is_marked, marked, depth + 1);
            }
        }
    }
    if has_marked {
        for key in ["/ActualText", "/Alt", "/E", "/T"] {
            element.remove(key);
        }
    }
    has_marked
}
