//! Fills in forms of real files with the real helper program.

// A failed step is a failed test.
#![allow(clippy::unwrap_used)]

use std::fs;
use std::time::Duration;

use ph_reader_lib::documents::Documents;
use ph_reader_lib::helper::forms::{Filled, Line, Look, Value};
use ph_reader_lib::helper::pages::{Added, Placed};
use ph_reader_lib::helper::{Changes, Helper};
use qpdf::{QPdf, QPdfArray, QPdfDictionary, QPdfObjectLike, QPdfStream, StreamDecodeLevel};

const APPLICATION: &[u8] = include_bytes!("../../tests/fixtures/application.pdf");

/// Saves a form with changes and opens the new file.
fn saved(pdf: &[u8], changes: Changes) -> Result<QPdf, String> {
    let folder = tempfile::tempdir().unwrap();
    let source = folder.path().join("form.pdf");
    fs::write(&source, pdf).unwrap();
    let documents = Documents::default();
    let id = documents.open(&[source]).documents[0].id;
    let program = env!("CARGO_BIN_EXE_ph-reader-helper");
    let helper = Helper::at(program, Duration::from_secs(60));
    let target = folder.path().join("filled.pdf");
    documents
        .save(&helper, id, None, changes, &target)
        .map_err(|error| error.to_string())?;
    Ok(QPdf::read_from_memory(fs::read(target).unwrap()).unwrap())
}

fn dictionary(from: &QPdfDictionary, key: &str) -> QPdfDictionary {
    from.get(key).unwrap().into()
}

/// Finds a field by its name.
fn field(pdf: &QPdf, name: &str) -> QPdfDictionary {
    let form = dictionary(&pdf.get_root().unwrap(), "/AcroForm");
    let fields = QPdfArray::from(form.get("/Fields").unwrap());
    let mut fields = fields.iter().map(QPdfDictionary::from);
    fields
        .find(|field| field.get("/T").unwrap().as_string() == name)
        .unwrap()
}

/// Gives the name of the object of a field in the fixture, as PDF.js writes it.
fn object(name: &str) -> String {
    let pdf = QPdf::read_from_memory(APPLICATION).unwrap();
    format!("{}R", field(&pdf, name).get_id())
}

fn look(object: String, words: &[&str]) -> Look {
    Look {
        object,
        lines: (0u8..)
            .zip(words)
            .map(|(index, text)| Line {
                x: 3.0,
                y: 40.0 - 13.0 * f64::from(index),
                text: (*text).into(),
            })
            .collect(),
        font_size: 11.0,
        color: "#000099".into(),
        ..Look::default()
    }
}

fn typed(name: &str, text: &str, words: &[&str]) -> Filled {
    Filled {
        value: Value::Text {
            text: text.into(),
            option: None,
        },
        looks: vec![look(object(name), words)],
    }
}

fn filled(fields: Vec<Filled>) -> Changes {
    Changes {
        fields,
        ..Changes::default()
    }
}

/// Reads what is drawn for a field.
fn drawn(field: &QPdfDictionary) -> (String, QPdfDictionary) {
    let normal = dictionary(field, "/AP").get("/N").unwrap();
    let stream = QPdfStream::from(normal);
    let data = stream.get_data(StreamDecodeLevel::All).unwrap();
    let content = String::from_utf8(data.to_vec()).unwrap();
    (content, stream.get_dictionary())
}

#[test]
fn writes_words_and_draws_them_in_the_frame_of_the_author() {
    let address = typed(
        "address",
        "House 12\nRoad 4 – é",
        &["House 12", "Road 4 – é"],
    );
    let pdf = saved(APPLICATION, filled(vec![address])).unwrap();
    let address = field(&pdf, "address");
    assert_eq!(
        address.get("/V").unwrap().as_string(),
        "House 12\nRoad 4 – é"
    );
    let (content, about) = drawn(&address);
    assert!(content.contains("0.549 0.600 0.722 RG"), "{content}");
    assert!(
        content.contains("0.500 0.500 483.000 55.000 re S"),
        "{content}"
    );
    assert!(content.contains("<486f757365203132> Tj"), "{content}");
    assert!(content.contains("<526f61642034209620e9> Tj"), "{content}");
    assert!(content.contains("0.000 0.000 0.600 rg"), "{content}");
    let fonts = dictionary(&dictionary(&about, "/Resources"), "/Font");
    assert!(fonts.has("/Helv"));
    // Nothing else is different.
    assert!(!field(&pdf, "full_name").has("/V"));
    assert_eq!(field(&pdf, "pipe").get("/V").unwrap().as_string(), "h");
}

#[test]
fn keeps_every_alphabet_in_the_value_but_draws_only_known_signs() {
    let bengali = typed("full_name", "নাম", &["নাম"]);
    assert!(saved(APPLICATION, filled(vec![bengali])).is_err());
    let undrawn = typed("full_name", "নাম", &[]);
    let pdf = saved(APPLICATION, filled(vec![undrawn])).unwrap();
    let value = field(&pdf, "full_name").get("/V").unwrap().as_string();
    assert_eq!(value, "নাম");
}

#[test]
fn turns_buttons_on_and_off() {
    let kind = |chosen: usize| {
        let pdf = QPdf::read_from_memory(APPLICATION).unwrap();
        let kids = QPdfArray::from(field(&pdf, "kind").get("/Kids").unwrap());
        let looks = kids.iter().enumerate().map(|(index, kid)| Look {
            object: format!("{}R", kid.get_id()),
            is_on: index == chosen,
            ..Look::default()
        });
        Filled {
            value: Value::Button,
            looks: looks.collect(),
        }
    };
    let confirm = |is_on| Filled {
        value: Value::Button,
        looks: vec![Look {
            object: object("confirm"),
            is_on,
            ..Look::default()
        }],
    };
    let pdf = saved(APPLICATION, filled(vec![kind(1), confirm(true)])).unwrap();
    let field_kind = field(&pdf, "kind");
    assert_eq!(field_kind.get("/V").unwrap().as_name(), "/Commercial");
    let kids = QPdfArray::from(field_kind.get("/Kids").unwrap());
    let states: Vec<_> = kids
        .iter()
        .map(|kid| QPdfDictionary::from(kid).get("/AS").unwrap().as_name())
        .collect();
    assert_eq!(states, ["/Off", "/Commercial"]);
    let field_confirm = field(&pdf, "confirm");
    assert_eq!(field_confirm.get("/V").unwrap().as_name(), "/Yes");
    assert_eq!(field_confirm.get("/AS").unwrap().as_name(), "/Yes");

    let pdf = saved(APPLICATION, filled(vec![kind(9), confirm(false)])).unwrap();
    assert_eq!(field(&pdf, "kind").get("/V").unwrap().as_name(), "/Off");
    assert_eq!(field(&pdf, "confirm").get("/AS").unwrap().as_name(), "/Off");
}

#[test]
fn draws_a_button_that_has_no_drawings() {
    let text = String::from_utf8(APPLICATION.to_vec()).unwrap();
    // The table of the file is wrong then, and is made again when it is read.
    let bare = text.replace("/AP << /N", "/XX << /N");
    let confirm = Filled {
        value: Value::Button,
        looks: vec![Look {
            object: object("confirm"),
            is_on: true,
            ..Look::default()
        }],
    };
    let pdf = saved(bare.as_bytes(), filled(vec![confirm])).unwrap();
    let confirm = field(&pdf, "confirm");
    assert_eq!(confirm.get("/AS").unwrap().as_name(), "/Yes");
    let states = dictionary(&dictionary(&confirm, "/AP"), "/N");
    assert!(states.has("/Yes") && states.has("/Off"));
}

#[test]
fn writes_the_choices_of_lists() {
    let mut papers = look(object("needs"), &["Plan", "Deed", "Photo", "Letter"]);
    papers.chosen = vec![[1.0, 33.0, 139.0, 46.0]];
    let papers = Filled {
        value: Value::List {
            values: vec!["Photo".into(), "Deed".into()],
            options: vec![2, 1],
        },
        looks: vec![papers],
    };
    let pipe = Filled {
        value: Value::Text {
            text: "o".into(),
            option: Some(2),
        },
        looks: vec![look(object("pipe"), &["One inch"])],
    };
    let pdf = saved(APPLICATION, filled(vec![papers, pipe])).unwrap();
    let papers = field(&pdf, "needs");
    let values = QPdfArray::from(papers.get("/V").unwrap());
    let values: Vec<_> = values.iter().map(|value| value.as_string()).collect();
    assert_eq!(values, ["Photo", "Deed"]);
    let places = QPdfArray::from(papers.get("/I").unwrap());
    let places: Vec<_> = places
        .iter()
        .map(|place| qpdf::QPdfScalar::from(place).as_i64())
        .collect();
    assert_eq!(places, [1, 2]);
    assert!(
        drawn(&papers)
            .0
            .contains("1.000 33.000 138.000 13.000 re f")
    );
    assert_eq!(field(&pdf, "pipe").get("/V").unwrap().as_string(), "o");
}

#[test]
fn draws_words_upright_on_a_turned_page() {
    let remarks = typed("remarks", "None", &["None"]);
    let pdf = saved(APPLICATION, filled(vec![remarks])).unwrap();
    let (content, about) = drawn(&field(&pdf, "remarks"));
    // The field is 22 wide and 220 high in the page, which is turned.
    assert!(
        content.contains("0.500 0.500 219.000 21.000 re S"),
        "{content}"
    );
    let matrix = QPdfArray::from(about.get("/Matrix").unwrap());
    let matrix: Vec<_> = matrix
        .iter()
        .map(|number| qpdf::QPdfScalar::from(number).as_f64())
        .collect();
    assert_eq!(matrix, [0.0, 1.0, -1.0, 0.0, 0.0, 0.0]);
}

#[test]
fn gives_a_copy_of_a_page_what_was_typed() {
    let mut changes = filled(vec![typed("full_name", "Nusrat Jahan", &["Nusrat Jahan"])]);
    changes.added = vec![Added::Copy {
        page: 1,
        without: Vec::new(),
    }];
    let place = |page| Placed {
        page,
        turns: 0,
        crop: None,
    };
    changes.order = Some(vec![place(1), place(3)]);
    let pdf = saved(APPLICATION, changes).unwrap();
    for name in ["full_name", "full_name 2"] {
        let value = field(&pdf, name).get("/V").unwrap().as_string();
        assert_eq!(value, "Nusrat Jahan");
    }
}

#[test]
fn finds_the_words_of_groups_of_buttons() {
    let folder = tempfile::tempdir().unwrap();
    let source = folder.path().join("form.pdf");
    fs::write(&source, APPLICATION).unwrap();
    let documents = Documents::default();
    let id = documents.open(&[source]).documents[0].id;
    let program = env!("CARGO_BIN_EXE_ph-reader-helper");
    let helper = Helper::at(program, Duration::from_secs(60));
    let labels = documents.read_marks(&helper, id, None).unwrap().labels;
    let words: Vec<_> = labels.iter().map(|label| label.text.as_str()).collect();
    assert_eq!(words, ["Connection type", "Connection type"]);
}

#[test]
fn refuses_a_field_that_is_not_there() {
    let wrong = Filled {
        value: Value::Button,
        looks: vec![Look {
            object: "999R".into(),
            ..Look::default()
        }],
    };
    assert!(saved(APPLICATION, filled(vec![wrong])).is_err());
}
