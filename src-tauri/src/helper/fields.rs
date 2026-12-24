//! The form fields that belong to pages. A field is known to the whole document, so it has to come
//! and go with its page.

use std::collections::HashSet;

use qpdf::{QPdf, QPdfArray, QPdfDictionary, QPdfObject, QPdfObjectLike, QPdfObjectType};

use super::copying::bring;
use super::reading::{DEEPEST, ObjectId, array, dictionary, id_of, name, text};

/// Lists the parts of fields that are on a page.
fn widgets(page: &QPdfDictionary) -> Vec<QPdfDictionary> {
    let annotations = array(page, "/Annots");
    let annotations = annotations.iter().flat_map(|list| list.iter());
    annotations
        .filter(|item| item.get_type() == QPdfObjectType::Dictionary)
        .map(QPdfDictionary::from)
        .filter(|item| name(item, "/Subtype") == "/Widget")
        .collect()
}

/// Finds the outermost field that something belongs to.
fn root_of(widget: QPdfDictionary) -> QPdfDictionary {
    let mut at = widget;
    for _ in 0..DEEPEST {
        match dictionary(&at, "/Parent") {
            Some(parent) => at = parent,
            None => break,
        }
    }
    at
}

fn take_out(list: &mut QPdfArray, id: ObjectId) {
    while let Some(place) = list.iter().position(|item| id_of(&item) == id) {
        list.remove(place);
    }
}

/// Takes the fields of removed pages out of the form, with what was typed into them.
pub(super) fn forget(pdf: &QPdf, gone: &[&QPdfDictionary]) {
    forget_widgets(pdf, gone.iter().flat_map(|page| widgets(page)));
}

/// Takes some parts of fields out of the form. A field without any part goes with what was typed.
pub(super) fn forget_widgets(pdf: &QPdf, gone: impl IntoIterator<Item = QPdfDictionary>) {
    let form = pdf
        .get_root()
        .and_then(|root| dictionary(&root, "/AcroForm"));
    let Some(mut fields) = form.and_then(|form| array(&form, "/Fields")) else {
        return;
    };
    for widget in gone {
        let mut at = widget;
        for _ in 0..DEEPEST {
            let id = id_of(&at);
            let Some(parent) = dictionary(&at, "/Parent") else {
                take_out(&mut fields, id);
                break;
            };
            let Some(mut kids) = array(&parent, "/Kids") else {
                break;
            };
            take_out(&mut kids, id);
            if !kids.is_empty() {
                break;
            }
            at = parent;
        }
    }
}

/// Adds the fields on copied pages to the form of the document that they are in now.
pub(super) fn adopt(to: &QPdf, from: &QPdf, copied: &[&QPdfDictionary]) {
    let here: Vec<_> = copied.iter().flat_map(|page| widgets(page)).collect();
    if here.is_empty() {
        return;
    }
    let Some(root) = to.get_root() else {
        return;
    };
    let form = dictionary(&root, "/AcroForm").unwrap_or_else(|| {
        let form = to.new_dictionary();
        root.set("/AcroForm", &form);
        form
    });
    let fields = array(&form, "/Fields").unwrap_or_else(|| {
        let fields = to.new_array();
        form.set("/Fields", &fields);
        fields
    });
    let known = fields
        .iter()
        .filter(|field| field.get_type() == QPdfObjectType::Dictionary);
    let mut names: HashSet<String> = known.map(|field| text(&field.into(), "/T")).collect();
    let on_pages: HashSet<ObjectId> = here.iter().map(id_of).collect();
    let mut done = HashSet::new();
    for widget in here {
        let field = root_of(widget);
        if !done.insert(id_of(&field)) {
            continue;
        }
        clean(&field, &on_pages, 0);
        // Two fields with one name would always hold the same.
        let own = text(&field, "/T");
        let free = (2..).map(|count| format!("{own} {count}"));
        let free = std::iter::once(own.clone())
            .chain(free)
            .find(|name| !names.contains(name));
        if let Some(name) = free {
            if name != own {
                field.set("/T", to.new_utf8_string(&name));
            }
            names.insert(name);
        }
        fields.push(&field);
    }
    let Some(old) = from
        .get_root()
        .and_then(|root| dictionary(&root, "/AcroForm"))
    else {
        return;
    };
    if !form.has("/NeedAppearances")
        && let Some(needs) = old.get("/NeedAppearances")
    {
        form.set("/NeedAppearances", to.new_bool(needs.as_bool()));
    }
    if !form.has("/DA")
        && let Some(line) = old.get("/DA")
    {
        form.set("/DA", to.new_binary_string(line.as_binary_string()));
    }
    if let Some(resources) = dictionary(&old, "/DR") {
        adopt_resources(to, &form, resources);
    }
}

/// Keeps only the parts of a field that are on copied pages. A signature is not valid in another
/// file, so only its picture stays.
fn clean(field: &QPdfDictionary, on_pages: &HashSet<ObjectId>, depth: usize) -> bool {
    if name(field, "/FT") == "/Sig" {
        field.remove("/V");
    }
    let Some(mut kids) = array(field, "/Kids").filter(|_| depth < DEEPEST) else {
        return on_pages.contains(&id_of(field));
    };
    for at in (0..kids.len()).rev() {
        let kid = kids.get(at);
        let kid = kid.filter(|kid| kid.get_type() == QPdfObjectType::Dictionary);
        if !kid.is_some_and(|kid| clean(&kid.into(), on_pages, depth + 1)) {
            kids.remove(at);
        }
    }
    !kids.is_empty()
}

/// Adds the fonts and the like that the fields use, unless the form has one with that name.
fn adopt_resources(to: &QPdf, form: &QPdfDictionary, resources: QPdfDictionary) {
    let brought: QPdfObject = bring(to, resources.into());
    if brought.get_type() != QPdfObjectType::Dictionary {
        return;
    }
    let brought = QPdfDictionary::from(brought);
    let Some(own) = dictionary(form, "/DR") else {
        form.set("/DR", &brought);
        return;
    };
    for kind in brought.keys() {
        let Some(more) = dictionary(&brought, &kind) else {
            continue;
        };
        let Some(known) = dictionary(&own, &kind) else {
            own.set(&kind, &more);
            continue;
        };
        for key in more.keys() {
            if let Some(value) = more.get(&key).filter(|_| !known.has(&key)) {
                known.set(&key, value);
            }
        }
    }
}
