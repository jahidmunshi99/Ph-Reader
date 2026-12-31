//! Puts new words, pictures and shapes into the content of pages. Unlike marks they are part of the
//! page afterwards. New words can stand for old ones, which are taken out; nothing else changes.

use std::fs;

use qpdf::{QPdf, QPdfArray, QPdfDictionary, QPdfObjectLike, QPdfObjectType, QPdfStream};

use super::appearance::{OWN_FONT, draw, draw_own};
use super::marks::{Kind, Mark};
use super::redaction::{Old, take_out};
use super::writing::{form_of, wrong};
use super::{Failure, Picture, Problem};

/// The most groups of pages that are looked through for something that a page inherits.
const DEEPEST: usize = 64;

/// Says in a piece of content which part of the work of PhReader it is.
pub(super) const PART: &str = "/PhReaderPart";
/// The bracket before the content that a page had.
pub(super) const OPEN: &str = "/Open";
/// The bracket after it.
pub(super) const CLOSE: &str = "/Close";

/// Adds the objects in their order, so that the last one is on top.
pub(super) fn add(pdf: &QPdf, objects: &[Mark], pictures: &[Picture]) -> Result<(), Failure> {
    let mut pages: Vec<u32> = objects.iter().map(|object| object.page).collect();
    pages.sort_unstable();
    pages.dedup();
    for number in pages {
        let page = number.checked_sub(1).and_then(|index| pdf.get_page(index));
        let page = page.ok_or_else(|| wrong("the page is not in the file"))?;
        let objects: Vec<_> = objects.iter().filter(|it| it.page == number).collect();
        let areas = objects.iter().filter_map(|object| object.replaces.as_ref());
        let mut old = take_out(pdf, &page, areas.map(|old| old.area).collect())?.into_iter();
        let list = own_resources(pdf, &page);
        let mut content = String::from("\n");
        for object in objects {
            let old = object.replaces.as_ref().and_then(|_| old.next());
            if old.is_some() && object.text.is_empty() {
                continue;
            }
            let form = make(pdf, object, old, pictures)?;
            let name = free_name(&list);
            list.set(&name, &form);
            let [x, y] = place(object);
            content += &format!(
                "q 1 0 0 1 {x:.3} {y:.3} cm {name} Do Q
"
            );
        }
        append(pdf, &page, &pdf.new_stream(content));
    }
    Ok(())
}

/// Draws one object.
fn make(
    pdf: &QPdf,
    object: &Mark,
    old: Option<Old>,
    pictures: &[Picture],
) -> Result<QPdfStream, Failure> {
    if let Some(fault) = object.fault() {
        return Err(wrong(fault));
    }
    if !is_content(object.kind) {
        return Err(wrong("this kind is not part of a page"));
    }
    let no_sign = |_| wrong("a sign is not in the fonts");
    if let (Some(own), Some((font, letters))) = (&object.own, old.and_then(|old| old.font)) {
        let drawing = draw_own(object, own, |code| letters.write(code)).map_err(no_sign)?;
        let form = form_of(pdf, &drawing);
        let fonts = pdf.new_dictionary();
        fonts.set(OWN_FONT, &font);
        let resources = pdf.new_dictionary();
        resources.set("/Font", &fonts);
        form.get_dictionary().set("/Resources", &resources);
        return Ok(form);
    }
    let drawing = draw(object, object.turns).map_err(no_sign)?;
    let form = form_of(pdf, &drawing);
    if object.kind == Kind::Image {
        let picture = pictures
            .iter()
            .find(|picture| Some(&picture.id) == object.image.as_ref())
            .ok_or_else(|| wrong("the picture is missing"))?;
        let images = pdf.new_dictionary();
        images.set("/Im", read_picture(pdf, picture)?);
        let resources = pdf.new_dictionary();
        resources.set("/XObject", &images);
        form.get_dictionary().set("/Resources", &resources);
    }
    Ok(form)
}

fn is_content(kind: Kind) -> bool {
    matches!(
        kind,
        Kind::TextBox
            | Kind::Rectangle
            | Kind::Ellipse
            | Kind::Line
            | Kind::Arrow
            | Kind::Image
            | Kind::Cover
    )
}

/// Where the drawing of an object begins on the page. What stands upright is drawn from its lower
/// left corner on, as the person sees it, and turned around that; the rest is where it belongs.
fn place(object: &Mark) -> [f64; 2] {
    let [left, bottom, right, top] = object.rect;
    match (object.kind, object.turns % 4) {
        (Kind::TextBox | Kind::Image, 0) => [left, bottom],
        (Kind::TextBox | Kind::Image, 1) => [right, bottom],
        (Kind::TextBox | Kind::Image, 2) => [right, top],
        (Kind::TextBox | Kind::Image, _) => [left, top],
        _ => [0.0, 0.0],
    }
}

/// Makes the picture from its files.
pub(super) fn read_picture(pdf: &QPdf, picture: &Picture) -> Result<QPdfStream, Failure> {
    let read = |path| {
        fs::read(path).map_err(|error| Failure::new(Problem::Request, error.kind().to_string()))
    };
    let about = |data: Vec<u8>, space: &str, is_jpeg: bool| {
        let stream = pdf.new_stream([]);
        let filter = if is_jpeg {
            "/DCTDecode"
        } else {
            "/FlateDecode"
        };
        stream.replace_data(data, pdf.new_name(filter), pdf.new_null());
        let dictionary = stream.get_dictionary();
        dictionary.set("/Type", pdf.new_name("/XObject"));
        dictionary.set("/Subtype", pdf.new_name("/Image"));
        dictionary.set("/Width", pdf.new_integer(picture.width.into()));
        dictionary.set("/Height", pdf.new_integer(picture.height.into()));
        dictionary.set("/ColorSpace", pdf.new_name(space));
        dictionary.set("/BitsPerComponent", pdf.new_integer(8));
        stream
    };
    let space = if picture.is_gray {
        "/DeviceGray"
    } else {
        "/DeviceRGB"
    };
    let image = about(read(&picture.data)?, space, picture.is_jpeg);
    if let Some(alpha) = &picture.alpha {
        let mask = about(read(alpha)?, "/DeviceGray", false);
        image.get_dictionary().set("/SMask", &mask);
    }
    Ok(image)
}

/// Gives a page its own list of drawings.
pub(super) fn own_resources(pdf: &QPdf, page: &QPdfDictionary) -> QPdfDictionary {
    own_list(pdf, page, "/XObject")
}

/// Gives a page its own list of what it uses, such as `/Font`. Pages often share one, and the others
/// must not change.
pub(super) fn own_list(pdf: &QPdf, page: &QPdfDictionary, key: &str) -> QPdfDictionary {
    let copy = |from: Option<QPdfDictionary>| {
        let to = pdf.new_dictionary();
        for (key, from) in from
            .iter()
            .flat_map(|from| from.keys().into_iter().map(move |key| (key, from)))
        {
            if let Some(value) = from.get(&key) {
                to.set(&key, value);
            }
        }
        to
    };
    let resources = copy(inherited(page, "/Resources"));
    let list = copy(dictionary(&resources, key));
    resources.set(key, &list);
    page.set("/Resources", &resources);
    list
}

fn dictionary(of: &QPdfDictionary, key: &str) -> Option<QPdfDictionary> {
    let found = of.get(key)?;
    (found.get_type() == QPdfObjectType::Dictionary).then(|| found.into())
}

/// Finds something of a page that can also stand in a group of pages above it.
fn inherited(page: &QPdfDictionary, key: &str) -> Option<QPdfDictionary> {
    let mut at = dictionary(page, key);
    let mut above = dictionary(page, "/Parent");
    for _ in 0..DEEPEST {
        let Some(group) = above.filter(|_| at.is_none()) else {
            break;
        };
        at = dictionary(&group, key);
        above = dictionary(&group, "/Parent");
    }
    at
}

pub(super) fn free_name(list: &QPdfDictionary) -> String {
    let mut number = 1;
    loop {
        let name = format!("/PhReader{number}");
        if !list.has(&name) {
            return name;
        }
        number += 1;
    }
}

/// Puts content after that of the page. What the page sets for itself, such as a scale, must not
/// change it, so the old content is put in brackets.
pub(super) fn append(pdf: &QPdf, page: &QPdfDictionary, content: &QPdfStream) {
    let parts: QPdfArray = pdf.new_array();
    let bracket = |content: &str, name: &str| {
        let stream = pdf.new_stream(content);
        stream.get_dictionary().set(PART, pdf.new_name(name));
        stream
    };
    parts.push(bracket("q\n", OPEN));
    if let Some(old) = page.get("/Contents") {
        match old.get_type() {
            QPdfObjectType::Array => {
                for item in QPdfArray::from(old).iter() {
                    parts.push(item);
                }
            }
            QPdfObjectType::Stream => parts.push(old),
            _ => {}
        }
    }
    parts.push(bracket("\nQ\n", CLOSE));
    parts.push(content);
    page.set("/Contents", &parts);
}
