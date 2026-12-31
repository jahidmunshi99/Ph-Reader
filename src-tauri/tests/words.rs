//! Replaces words of pages with the real helper program.

// A failed step is a failed test.
#![allow(clippy::unwrap_used)]

use std::fs;
use std::path::Path;
use std::time::Duration;

use ph_reader_lib::documents::{Documents, Source};
use ph_reader_lib::errors::AppError;
use ph_reader_lib::helper::marks::{Mark, Rect};
use ph_reader_lib::helper::redaction::Words;
use ph_reader_lib::helper::{Changes, Helper};
use qpdf::{QPdf, QPdfDictionary, QPdfObject, QPdfStream, StreamDecodeLevel};
use serde_json::{Value, json};

const FONT: &str = "/Font <</F1 5 0 R>>";
const HELVETICA: &str = "<</Type /Font /Subtype /Type1 /BaseFont /Helvetica>>";

fn stream(about: &str, data: &str) -> String {
    let length = data.len();
    format!("<<{about} /Length {length}>>\nstream\n{data}\nendstream")
}

/// One page with this content and these resources, and more objects from number 5 on.
fn page(content: &str, resources: &str, more: &[String]) -> Vec<u8> {
    let mut objects = vec![
        "<</Type /Catalog /Pages 2 0 R>>".into(),
        "<</Type /Pages /Kids [3 0 R] /Count 1>>".into(),
        format!(
            "<</Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R /Resources <<{resources}>> >>"
        ),
        stream("", content),
    ];
    objects.extend(more.iter().cloned());
    let mut file = String::from("%PDF-1.7\n");
    let mut table = format!("xref\n0 {}\n0000000000 65535 f \n", objects.len() + 1);
    for (number, object) in (1..).zip(&objects) {
        table += &format!("{:010} 00000 n \n", file.len());
        file += &format!("{number} 0 obj\n{object}\nendobj\n");
    }
    let (start, size) = (file.len(), objects.len() + 1);
    file += &format!("{table}trailer <</Size {size} /Root 1 0 R>>\nstartxref\n{start}\n%%EOF\n");
    file.into_bytes()
}

/// New words for those in an area.
fn words(id: &str, area: Rect, text: &str, own: Value) -> Mark {
    let [left, bottom, ..] = area;
    let mut mark = json!({
        "id": format!("phr-{id}"), "page": 1, "kind": "textBox", "color": "#112233",
        "rect": [left - 3.0, bottom - 6.0, left + 80.0, bottom + 12.0], "fontSize": 10,
        "lines": [text], "text": text, "author": "", "created": "",
        "replaces": { "area": area, "cover": area, "paper": "#ffffff" },
    });
    if !own.is_null() {
        mark["own"] = own;
    }
    serde_json::from_value(mark).unwrap()
}

fn find(file: &[u8], area: Rect) -> Words {
    let folder = tempfile::tempdir().unwrap();
    let path = folder.path().join("a.pdf");
    fs::write(&path, file).unwrap();
    let documents = Documents::default();
    let id = documents.open(&[path]).documents[0].id;
    let source = Source {
        id,
        password: None,
        changes: Changes::default(),
    };
    documents.find_words(&helper(), source, 1, area).unwrap()
}

fn helper() -> Helper {
    let program = env!("CARGO_BIN_EXE_ph-reader-helper");
    Helper::at(program, Duration::from_secs(60))
}

fn replace(file: &[u8], objects: Vec<Mark>) -> Result<Vec<u8>, AppError> {
    let folder = tempfile::tempdir().unwrap();
    let path = folder.path().join("a.pdf");
    fs::write(&path, file).unwrap();
    let documents = Documents::default();
    let id = documents.open(&[path]).documents[0].id;
    let changes = Changes {
        objects,
        ..Changes::default()
    };
    let target = folder.path().join("b.pdf");
    documents.save(&helper(), id, None, changes, &target)?;
    Ok(fs::read(target).unwrap())
}

/// The content of the page in one line, with one space between its parts.
fn content(file: &[u8]) -> String {
    let pdf = QPdf::read_from_memory(file).unwrap();
    let data = pdf.get_page(0).unwrap().get_page_content_data().unwrap();
    one_line(&data)
}

fn one_line(data: &[u8]) -> String {
    let text = String::from_utf8_lossy(data).into_owned();
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// A drawing of the page.
fn drawing(file: &[u8], name: &str) -> (String, QPdfDictionary) {
    let pdf = QPdf::read_from_memory(file).unwrap();
    let list = |from: &QPdfDictionary, key: &str| QPdfDictionary::from(from.get(key).unwrap());
    let page = pdf.get_page(0).unwrap();
    let drawings = list(&list(&page, "/Resources"), "/XObject");
    let drawing = QPdfStream::from(drawings.get(name).unwrap());
    let data = drawing.get_data(StreamDecodeLevel::All).unwrap();
    (
        one_line(&data),
        list(&drawing.get_dictionary(), "/Resources"),
    )
}

/// The band through the letters of a line of size 10 that stands at this height.
fn band(left: f64, baseline: f64, right: f64) -> Rect {
    [left, baseline + 1.0, right, baseline + 4.0]
}

#[test]
fn only_the_words_change() {
    let picture = stream(
        "/Type /XObject /Subtype /Image /Width 1 /Height 1 /ColorSpace /Broken /BitsPerComponent 8 /Filter /JPXDecode",
        "x",
    );
    let file = page(
        "0 0 200 200 re f q 200 0 0 200 0 0 cm /Im Do Q BT /F1 10 Tf 20 100 Td (Total: 120) Tj \
         0 -12 Td (Next line) Tj ET /Span <</ActualText (Total) /Lang (en)>> BDC EMC",
        &format!("{FONT} /XObject <</Im 6 0 R /Unused 6 0 R>>"),
        &[HELVETICA.into(), picture],
    );
    let area = band(19.0, 100.0, 80.0);
    assert_eq!(find(&file, area), Words::Seen);
    assert_eq!(find(&file, band(19.0, 60.0, 80.0)), Words::None);

    let after = replace(&file, vec![words("1", area, "Total: 135", Value::Null)]).unwrap();
    let left = content(&after);
    // The surface and the picture below are whole, and so is the line after it.
    assert!(
        left.contains("0 0 200 200 re f q 200 0 0 200 0 0 cm /Im Do Q"),
        "{left}"
    );
    assert!(left.contains("0 -12 Td (Next line) Tj"), "{left}");
    assert!(!left.contains("Total"), "{left}");
    assert!(left.contains("/Lang <656E>"), "{left}");
    assert!(left.ends_with("/PhReader1 Do Q"), "{left}");
    assert_eq!(find(&after, band(19.0, 88.0, 80.0)), Words::Seen);
    let (new, resources) = drawing(&after, "/PhReader1");
    assert!(
        new.contains("/Helv 10.000 Tf") && new.contains("<546f74616c3a20313335> Tj"),
        "{new}"
    );
    assert!(resources.has("/Font"));

    // Without new words the old ones are only gone.
    let after = replace(&file, vec![words("1", area, "", Value::Null)]).unwrap();
    assert!(!content(&after).contains("Total") && !content(&after).contains("PhReader"));
}

#[test]
fn new_words_can_have_the_font_of_the_old_ones() {
    // A font of its own kind, whose letters are 1 to 3, in a part of the page with its own lists.
    let font = "<</Type /Font /Subtype /TrueType /BaseFont /ABCDEF+Mine /FirstChar 1 /LastChar 3 /Widths [500 600 700]>>";
    let part = stream(
        "/Type /XObject /Subtype /Form /BBox [0 0 200 200] /Matrix [1 0 0 1 10 0] /Resources <</Font <</Own1 5 0 R>> >>",
        "BT /Own1 10 Tf 20 100 Td <0102> Tj ET",
    );
    let file = page(
        "/Fm Do /Fm Do",
        "/XObject <</Fm 6 0 R>>",
        &[font.into(), part],
    );
    let area = band(30.0, 100.0, 45.0);
    let own = json!({ "lines": [[3, -250, 1]], "width": 1.45 });
    let after = replace(&file, vec![words("1", area, "c a", own)]).unwrap();
    let (new, resources) = drawing(&after, "/PhReader1");
    assert!(
        new.contains("/Own 10.000 Tf") && new.contains("[<03>-250<01>] TJ"),
        "{new}"
    );
    let fonts = QPdfDictionary::from(resources.get("/Font").unwrap());
    let font: QPdfObject = fonts.get("/Own").unwrap();
    assert!(QPdfDictionary::from(font).has("/Widths"));
    let (old, _) = drawing(&after, "/PhReaderNew1");
    assert!(!old.contains("0102"), "{old}");

    // A number that the font cannot have is not written.
    let own = json!({ "lines": [[300]], "width": 1 });
    let error = replace(&file, vec![words("1", area, "x", own)]).unwrap_err();
    assert_eq!(error.code(), "INTERNAL");
}

#[test]
fn several_lines_change_and_change_again() {
    let file = page(
        "BT /F1 10 Tf 20 150 Td (First) Tj 0 -30 Td (Second) Tj 0 -30 Td (Third) Tj ET",
        FONT,
        &[HELVETICA.into()],
    );
    let (first, second) = (band(19.0, 150.0, 80.0), band(19.0, 120.0, 80.0));
    let after = replace(
        &file,
        vec![
            words("1", first, "One", Value::Null),
            words("2", second, "Two", Value::Null),
        ],
    )
    .unwrap();
    let left = content(&after);
    assert!(!left.contains("First") && !left.contains("Second") && left.contains("(Third)"));
    // The new words are words of the page now.
    assert_eq!(find(&after, first), Words::Seen);
    let again = replace(&after, vec![words("3", first, "Eins", Value::Null)]).unwrap();
    assert_eq!(find(&again, first), Words::Seen);
    assert_eq!(find(&again, second), Words::Seen);
    assert_eq!(content(&again).matches("PhReader1 Do").count(), 0);
}

#[test]
fn it_says_when_words_cannot_be_replaced() {
    let scan = "BT /F1 10 Tf 3 Tr 20 100 Td (Hidden) Tj ET";
    let area = band(19.0, 100.0, 80.0);
    let file = page(scan, FONT, &[HELVETICA.into()]);
    assert_eq!(find(&file, area), Words::Unseen);

    // Nobody can say where the letters of this font are, but those of the other one are found.
    let file = page(
        "BT /F2 10 Tf 20 100 Td (Un) Tj (known) Tj 0 -30 Td /F1 10 Tf (Known) Tj ET (damaged",
        "/Font <</F1 5 0 R /F2 6 0 R>>",
        &[
            HELVETICA.into(),
            "<</Type /Font /Subtype /Type1 /BaseFont /Mystery>>".into(),
        ],
    );
    assert_eq!(find(&file, area), Words::None);
    let whole = String::from_utf8(file)
        .unwrap()
        .replace("(damaged", "( whole)");
    assert_eq!(find(whole.as_bytes(), area), Words::None);
    let known = band(19.0, 70.0, 80.0);
    assert_eq!(find(whole.as_bytes(), known), Words::Seen);
    let error = replace(whole.as_bytes(), vec![words("1", area, "x", Value::Null)]).unwrap_err();
    assert_eq!(error.code(), "INTERNAL");
}

#[test]
fn it_works_with_files_of_other_programs() {
    for file in ["bengali.pdf", "form.pdf", "letter.pdf"] {
        let file = fs::read(Path::new("../tests/fixtures").join(file)).unwrap();
        let everything = [0.0, 0.0, 2000.0, 2000.0];
        assert_eq!(find(&file, everything), Words::Seen);
        let after = replace(&file, vec![words("1", everything, "", Value::Null)]).unwrap();
        assert_eq!(find(&after, everything), Words::None);
    }
}
