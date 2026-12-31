//! Moves, adds and removes pages of real files with the real helper program, and makes new files
//! from them.

// A failed step is a failed test.
#![allow(clippy::unwrap_used)]

use std::fs;
use std::path::{Path, PathBuf};
use std::time::Duration;

use ph_reader_lib::documents::{Documents, NewFile, Source, SourcePages};
use ph_reader_lib::helper::marks::{Font, Kind, Mark, Operation};
use ph_reader_lib::helper::pages::{Added, Placed};
use ph_reader_lib::helper::redaction::{Place, Redaction};
use ph_reader_lib::helper::stamps::{Stamp, StampKind, StampPart};
use ph_reader_lib::helper::{Changes, Helper, Input};
use qpdf::{
    EncryptionParams, EncryptionParamsR6, PrintPermission, QPdf, QPdfArray, QPdfDictionary,
    QPdfObjectLike, QPdfObjectType, QPdfScalar, QPdfStream, StreamDecodeLevel,
};
use tempfile::TempDir;

/// A folder with open files.
struct Desk {
    folder: TempDir,
    helper: Helper,
    documents: Documents,
}

/// Checks that Windows does not take a new file for a temporary one.
fn assert_lasting(path: &Path) {
    #[cfg(windows)]
    {
        const TEMPORARY: u32 = 0x100;
        let about = fs::metadata(path).unwrap();
        let attributes = std::os::windows::fs::MetadataExt::file_attributes(&about);
        assert_eq!(attributes & TEMPORARY, 0);
    }
    assert!(path.is_file());
}

impl Desk {
    fn new() -> Self {
        let program = env!("CARGO_BIN_EXE_ph-reader-helper");
        Self {
            folder: tempfile::tempdir().unwrap(),
            helper: Helper::at(program, Duration::from_secs(60)),
            documents: Documents::default(),
        }
    }

    fn path(&self, name: &str) -> PathBuf {
        self.folder.path().join(name)
    }

    fn open(&self, name: &str, pdf: &[u8]) -> u32 {
        fs::write(self.path(name), pdf).unwrap();
        self.documents.open(&[self.path(name)]).documents[0].id
    }

    /// Saves changes to a new file and opens that with qpdf.
    fn saved(&self, id: u32, changes: Changes) -> QPdf {
        let target = self.path("after.pdf");
        self.documents
            .save(&self.helper, id, None, changes, &target)
            .unwrap();
        assert_lasting(&target);
        // A file that is open in qpdf could not be replaced on Windows.
        QPdf::read_from_memory(fs::read(target).unwrap()).unwrap()
    }

    fn collected(&self, sources: Vec<SourcePages>, keeps_bookmarks: bool) -> QPdf {
        let target = self.path("new.pdf");
        self.documents
            .collect(&self.helper, sources, keeps_bookmarks, &target)
            .unwrap();
        assert_lasting(&target);
        // A file that is open in qpdf could not be replaced on Windows.
        QPdf::read_from_memory(fs::read(target).unwrap()).unwrap()
    }

    fn files(&self) -> Vec<String> {
        let files = fs::read_dir(self.folder.path()).unwrap();
        let mut names: Vec<_> = files
            .map(|file| file.unwrap().file_name().into_string().unwrap())
            .collect();
        names.sort();
        names
    }
}

/// Makes a PDF. Its pages are the objects from 10 on, and each says its name and number; `more` are
/// other objects from 100 on.
fn pdf(name: &str, pages: &[&str], more: &[&str], root: &str) -> Vec<u8> {
    let kids: String = (0..pages.len())
        .map(|at| format!("{} 0 R ", 10 + at))
        .collect();
    let mut objects = vec![
        (1, format!("<< /Type /Catalog /Pages 2 0 R {root} >>")),
        (
            2,
            format!(
                "<< /Type /Pages /Kids [{kids}] /Count {} /MediaBox [0 0 600 800] >>",
                pages.len()
            ),
        ),
    ];
    for (at, page) in pages.iter().enumerate() {
        let words = format!("({name} {}) Tj", at + 1);
        let content = format!("<< /Length {} >>\nstream\n{words}\nendstream", words.len());
        objects.push((50 + at, content));
        let page = format!(
            "<< /Type /Page /Parent 2 0 R /Resources << >> /Contents {} 0 R {page} >>",
            50 + at
        );
        objects.push((10 + at, page));
    }
    for (at, object) in more.iter().enumerate() {
        objects.push((100 + at, (*object).to_owned()));
    }
    let mut file = String::from("%PDF-1.7\n");
    let mut table = String::from("xref\n0 1\n0000000000 65535 f \n");
    for (id, object) in objects {
        table += &format!("{id} 1\n{:010} 00000 n \n", file.len());
        file += &format!("{id} 0 obj\n{object}\nendobj\n");
    }
    let start = file.len();
    file += &format!("{table}trailer\n<< /Size 200 /Root 1 0 R >>\nstartxref\n{start}\n%%EOF\n");
    file.into_bytes()
}

/// What the pages say, with their turns.
fn pages(pdf: &QPdf) -> Vec<String> {
    let pages = pdf.get_pages().unwrap();
    pages
        .iter()
        .map(|page| {
            let content = page.get_page_content_data().unwrap();
            // Without content there is no address that could be read.
            let content = if content.is_empty() {
                String::new()
            } else {
                String::from_utf8_lossy(&content).into_owned()
            };
            let words = content.split(['(', ')']).nth(1).unwrap_or("empty");
            match page.get("/Rotate") {
                Some(angle) => format!("{words} turned {angle}"),
                None => words.to_owned(),
            }
        })
        .collect()
}

fn order(pages: &[(u32, u32)]) -> Option<Vec<Placed>> {
    let pages = pages.iter();
    Some(
        pages
            .map(|&(page, turns)| Placed {
                page,
                turns,
                crop: None,
            })
            .collect(),
    )
}

fn at(from: &QPdfDictionary, path: &[&str]) -> QPdfDictionary {
    let mut at = QPdfDictionary::from(from.as_object().clone());
    for key in path {
        assert!(at.has(key), "{key} is missing");
        at = at.get(key).unwrap().into();
    }
    at
}

/// The titles of the bookmarks and the pages they lead to, from 1; 0 for none.
fn bookmarks(pdf: &QPdf) -> Vec<(String, usize)> {
    fn read(parent: &QPdfDictionary, pages: &[u32], found: &mut Vec<(String, usize)>) {
        let mut next = parent.get("/First").map(QPdfDictionary::from);
        while let Some(item) = next {
            let page = item.get("/Dest").map(QPdfArray::from);
            let page = page.map(|place| place.get(0).unwrap().get_id());
            let page = page.and_then(|id| pages.iter().position(|page| *page == id));
            let title = item.get("/Title").unwrap().as_string();
            found.push((title, page.map_or(0, |at| at + 1)));
            read(&item, pages, found);
            next = item.get("/Next").map(QPdfDictionary::from);
        }
    }
    let ids: Vec<_> = pdf
        .get_pages()
        .unwrap()
        .iter()
        .map(|p| p.get_id())
        .collect();
    let mut found = Vec::new();
    let root = pdf.get_root().unwrap();
    if root.has("/Outlines") {
        read(&at(&root, &["/Outlines"]), &ids, &mut found);
    }
    found
}

fn source(id: u32) -> Source {
    Source {
        id,
        password: None,
        changes: Changes::default(),
    }
}

fn take(id: u32, pages: &[u32], title: Option<&str>) -> SourcePages {
    SourcePages {
        source: source(id),
        pages: pages.to_vec(),
        title: title.map(Into::into),
    }
}

fn input(document: u32) -> Input {
    Input {
        document,
        // Whatever the interface says, the app reads only what is open.
        path: "/etc/passwd".into(),
        password: None,
    }
}

/// A document with bookmarks, a link, names for pages and a form.
fn report() -> Vec<u8> {
    pdf(
        "a",
        &[
            "/Annots [106 0 R]",
            "/Annots [107 0 R 108 0 R]",
            "",
            "/Annots [109 0 R]",
        ],
        &[
            "<< /First 101 0 R /Last 103 0 R /Count 2 >>",
            "<< /Title (One) /Parent 100 0 R /Next 103 0 R /First 102 0 R /Last 102 0 R /Count 1 \
             /Dest [10 0 R /XYZ 0 700 null] >>",
            "<< /Title (Inside) /Parent 101 0 R /A << /S /GoTo /D (third) >> >>",
            "<< /Title (Two) /Parent 100 0 R /Prev 101 0 R /Dest /second >>",
            "<< /Names [(third) << /D [12 0 R /Fit] >>] >>",
            "<< /Fields [107 0 R 110 0 R] /DR << /Font << /Helv 111 0 R >> >> /DA (/Helv 0 Tf) >>",
            "<< /Subtype /Link /Rect [0 0 9 9] /Dest (third) >>",
            "<< /Subtype /Widget /FT /Tx /T (name) /V (secret words) /Rect [0 0 9 9] >>",
            "<< /Subtype /Widget /Parent 110 0 R /Rect [0 0 9 9] >>",
            "<< /Subtype /Widget /Parent 110 0 R /Rect [0 0 9 9] >>",
            "<< /FT /Tx /T (twice) /V (both) /Kids [108 0 R 109 0 R] >>",
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        ],
        "/Outlines 100 0 R /Names << /Dests 104 0 R >> /Dests << /second [11 0 R /Fit] >> \
         /AcroForm 105 0 R /PageLabels << /Nums [0 << /S /r >> 2 << /S /D /St 7 >>] >>",
    )
}

#[test]
fn moves_turns_and_removes_pages() {
    let desk = Desk::new();
    let id = desk.open("a.pdf", &report());
    let changes = Changes {
        order: order(&[(4, 0), (1, 1), (3, 6)]),
        ..Changes::default()
    };
    let after = desk.saved(id, changes);
    assert_eq!(pages(&after), ["a 4", "a 1 turned 90", "a 3 turned 180"]);

    // The names of the pages go with them.
    let root = after.get_root().unwrap();
    let labels = at(&root, &["/PageLabels"]).get("/Nums").unwrap();
    assert_eq!(
        labels.to_string(),
        "[ 0 << /S /D /St 8 >> 1 << /S /r /St 1 >> 2 << /S /D /St 7 >> ]"
    );
    assert_eq!(bookmarks(&after), [("One".into(), 2), ("Inside".into(), 0)]);
    // Nothing of the removed page is left, and a field on two pages keeps the other one.
    for id in 1..200 {
        if let Some(object) = after.get_object_by_id(id, 0) {
            let text = object.to_string();
            assert!(
                !text.contains("secret") && !text.contains("(name)"),
                "{text}"
            );
        }
    }
    let fields = QPdfArray::from(at(&root, &["/AcroForm"]).get("/Fields").unwrap());
    assert_eq!(fields.len(), 1);
    let field = QPdfDictionary::from(fields.get(0).unwrap());
    assert_eq!(QPdfArray::from(field.get("/Kids").unwrap()).len(), 1);
}

#[test]
fn an_order_that_is_wrong_changes_nothing() {
    let desk = Desk::new();
    let id = desk.open("a.pdf", &pdf("a", &["", ""], &[], ""));
    for pages in [&[][..], &[(3, 0)], &[(0, 0)], &[(1, 0), (1, 0)]] {
        let changes = Changes {
            order: order(pages),
            ..Changes::default()
        };
        let target = desk.path("after.pdf");
        let result = desk
            .documents
            .save(&desk.helper, id, None, changes, &target);
        assert_eq!(result.unwrap_err().code(), "INTERNAL", "{pages:?}");
    }
    assert_eq!(desk.files(), ["a.pdf"]);
}

#[test]
fn added_pages_keep_their_numbers_for_marks() {
    let desk = Desk::new();
    let id = desk.open("a.pdf", &pdf("a", &["", "/Rotate 90"], &[], ""));
    fs::write(desk.path("b.pdf"), report()).unwrap();
    let other = desk.documents.open_sources(&[desk.path("b.pdf")]);
    let mark = Mark {
        id: "phr-1".into(),
        object: None,
        page: 5,
        turns: 0,
        kind: Kind::Rectangle,
        rect: [10.0, 10.0, 50.0, 50.0],
        quads: vec![],
        strokes: vec![],
        line: None,
        color: "#ff0000".into(),
        width: 1.0,
        fill: None,
        font: Font::Sans,
        is_bold: false,
        is_italic: false,
        image: None,
        font_size: 0.0,
        lines: vec![],
        text_width: 0.0,
        text: "on the new page".into(),
        author: String::new(),
        created: "2026-12-24T10:00:00Z".into(),
        replies: vec![],
        is_resolved: false,
        is_locked: false,
        replaces: None,
        own: None,
    };
    let page = |page| Added::Page { file: 0, page };
    let changes = Changes {
        operations: vec![Operation::Add { mark }],
        files: vec![input(other.documents[0].id)],
        added: vec![
            page(1),
            // Added and taken away again.
            Added::Blank {
                width: 9e9,
                height: 1.0,
            },
            Added::Blank {
                width: 300.0,
                height: 200.0,
            },
            page(3),
            page(2),
        ],
        order: order(&[(1, 0), (3, 0), (5, 1), (7, 0), (6, 0), (2, 0)]),
        ..Changes::default()
    };
    let after = desk.saved(id, changes);
    assert_eq!(
        pages(&after),
        [
            "a 1",
            "a 1",
            "empty turned 90",
            "a 2",
            "a 3",
            "a 2 turned 90"
        ]
    );
    let blank = after.get_page(2).unwrap();
    assert_eq!(
        blank.get("/MediaBox").unwrap().to_string(),
        "[ 0 0 300 200 ]"
    );
    // Another window; here the document is still what was opened.
    let other = Documents::default();
    let id = other.open(&[desk.path("after.pdf")]).documents[0].id;
    let reading = other.read_marks(&desk.helper, id, None).unwrap();
    let marks: Vec<_> = reading.marks.iter().map(|m| (m.page, &*m.text)).collect();
    assert_eq!(marks, [(3, "on the new page")]);

    // The link leads to the copy of its page.
    let first = after.get_page(1).unwrap();
    let link = QPdfArray::from(first.get("/Annots").unwrap())
        .get(0)
        .unwrap();
    let place = QPdfArray::from(QPdfDictionary::from(link).get("/Dest").unwrap());
    let third = after.get_page(4).unwrap();
    assert_eq!(place.get(0).unwrap().get_id(), third.get_id());
    // The fields came along, without the part that is on another page.
    let form = at(&after.get_root().unwrap(), &["/AcroForm"]);
    let fields = QPdfArray::from(form.get("/Fields").unwrap());
    let names: Vec<_> = fields
        .iter()
        .map(|field| QPdfDictionary::from(field).get("/T").unwrap().as_string())
        .collect();
    assert_eq!(names, ["name", "twice"]);
    let kids = QPdfDictionary::from(fields.get(1).unwrap()).get("/Kids");
    assert_eq!(QPdfArray::from(kids.unwrap()).len(), 1);
    at(&form, &["/DR", "/Font", "/Helv"]);
}

#[test]
fn combines_files_with_their_bookmarks() {
    let desk = Desk::new();
    let a = desk.open("a.pdf", &report());
    let b = desk.open("b.pdf", &pdf("b", &["", ""], &[], ""));
    let sources = || {
        vec![
            take(b, &[2], Some("b.pdf")),
            take(a, &[2, 3], Some("রিপোর্ট.pdf")),
            take(a, &[2], None),
        ]
    };
    let new = desk.collected(sources(), true);
    assert_eq!(pages(&new), ["b 2", "a 2", "a 3", "a 2"]);
    let expected = [
        ("b.pdf", 1),
        ("রিপোর্ট.pdf", 2),
        ("One", 0),
        ("Inside", 3),
        ("Two", 2),
        ("Two", 4),
    ];
    assert_eq!(
        bookmarks(&new),
        expected.map(|(title, at)| (title.into(), at))
    );
    // Fields with one name would always hold the same.
    let form = at(&new.get_root().unwrap(), &["/AcroForm"]);
    let names: Vec<_> = QPdfArray::from(form.get("/Fields").unwrap())
        .iter()
        .map(|field| QPdfDictionary::from(field).get("/T").unwrap().as_string())
        .collect();
    assert_eq!(names, ["name", "twice", "name 2", "twice 2"]);

    let plain = desk.collected(sources(), false);
    assert_eq!(bookmarks(&plain).len(), 2);
    // It never replaces a file that is open.
    let target = desk.path("a.pdf");
    let result = desk
        .documents
        .collect(&desk.helper, sources(), true, &target);
    assert_eq!(result.unwrap_err().code(), "FILE_NOT_SAVED");
    assert_eq!(fs::read(target).unwrap(), report());
}

#[test]
fn pages_of_a_protected_file_lose_the_password_only_in_the_new_file() {
    let desk = Desk::new();
    let plain = QPdf::read_from_memory(pdf("a", &["", ""], &[], "")).unwrap();
    let protected = plain
        .writer()
        .encryption_params(EncryptionParams::R6(EncryptionParamsR6 {
            user_password: "open".into(),
            owner_password: "owner".into(),
            allow_accessibility: true,
            allow_extract: true,
            allow_assemble: true,
            allow_annotate_and_form: true,
            allow_form_filling: true,
            allow_modify_other: true,
            allow_print: PrintPermission::Full,
            encrypt_metadata: true,
        }))
        .write_to_memory()
        .unwrap();
    let id = desk.open("a.pdf", &protected);
    let mut pages_of = take(id, &[2], None);
    let result = desk.documents.collect(
        &desk.helper,
        vec![pages_of.clone()],
        true,
        &desk.path("new.pdf"),
    );
    assert_eq!(result.unwrap_err().code(), "PDF_NOT_EDITABLE");
    pages_of.source.password = Some("open".into());
    let new = desk.collected(vec![pages_of], true);
    assert_eq!(pages(&new), ["a 2"]);

    let changes = Changes {
        order: order(&[(2, 0), (1, 0)]),
        ..Changes::default()
    };
    let target = desk.path("after.pdf");
    let password = Some("open".to_owned());
    desk.documents
        .save(&desk.helper, id, password, changes, &target)
        .unwrap();
    assert!(QPdf::read(&target).is_err());
    let after = QPdf::read_encrypted(&target, "open").unwrap();
    assert_eq!(pages(&after), ["a 2", "a 1"]);
}

#[test]
fn splits_into_files_that_replace_nothing() {
    let desk = Desk::new();
    let id = desk.open("a.pdf", &report());
    fs::write(desk.path("a part 1.pdf"), "other").unwrap();
    let part = |name: &str, pages: &[u32]| NewFile {
        name: name.into(),
        pages: pages.to_vec(),
    };
    let mut changed = source(id);
    changed.changes.order = order(&[(4, 0), (3, 0), (1, 0)]);
    let parts = vec![part("a part 1", &[1]), part("../a part 2.pdf", &[2, 3])];
    let names = desk.documents.split(&desk.helper, changed, parts).unwrap();
    assert_eq!(names, ["a part 1 (2).pdf", "_a part 2.pdf"]);
    assert_eq!(fs::read(desk.path("a part 1.pdf")).unwrap(), b"other");
    assert_lasting(&desk.path(&names[1]));
    let second = QPdf::read(desk.path(&names[1])).unwrap();
    assert_eq!(pages(&second), ["a 3", "a 1"]);
    assert_eq!(
        bookmarks(&second),
        [("One".into(), 2), ("Inside".into(), 1)]
    );

    // A wrong part leaves nothing behind.
    let before = desk.files();
    let parts = vec![part("x", &[1]), part("y", &[9])];
    let result = desk.documents.split(&desk.helper, source(id), parts);
    assert_eq!(result.unwrap_err().code(), "INTERNAL");
    assert_eq!(desk.files(), before);
}

#[test]
fn finds_where_to_split_by_size() {
    let desk = Desk::new();
    let big = format!(
        "<< /Type /XObject /Subtype /Form /BBox [0 0 1 1] /Length 50000 >>\nstream\n{}\nendstream",
        "%".repeat(50_000)
    );
    let page = |id: u32| format!("/Resources << /XObject << /A {id} 0 R >> >>");
    let (shared, own) = (page(100), page(101));
    let file = pdf("a", &[&shared, &shared, &own, ""], &[&big, &big], "");
    let file = String::from_utf8(file)
        .unwrap()
        .replace("/Resources << >>", "");
    let id = desk.open("a.pdf", file.as_bytes());
    let divide = |limit| {
        let lengths = desk.documents.divide(&desk.helper, source(id), limit);
        lengths.unwrap()
    };
    assert_eq!(divide(200_000), [4]);
    assert_eq!(divide(60_000), [2, 2]);
    // No file can be smaller than its largest page.
    assert_eq!(divide(10), [1, 1, 1, 1]);
}

#[test]
fn a_file_that_gives_pages_is_not_the_open_document() {
    let desk = Desk::new();
    let id = desk.open("a.pdf", &pdf("a", &[""], &[], ""));
    let path = desk.path("a.pdf");
    let apart = desk.documents.open_sources(std::slice::from_ref(&path));
    let apart = apart.documents[0].id;
    assert_ne!(apart, id);
    assert_eq!(desk.documents.open(&[path]).documents[0].id, id);
    desk.documents.close(apart);
    desk.documents.read(id, 0, 4).unwrap();
}

/// What is on a page, without what is in its drawings.
fn content(pdf: &QPdf, page: u32) -> String {
    let data = pdf.get_page(page - 1).unwrap();
    String::from_utf8_lossy(&data.get_page_content_data().unwrap()).into_owned()
}

/// Everything in the file, with the data of its streams.
fn everything(pdf: &QPdf) -> String {
    let objects = (1..300).filter_map(|id| pdf.get_object_by_id(id, 0));
    let texts = objects.map(|object| {
        if object.get_type() != QPdfObjectType::Stream {
            return object.to_string();
        }
        let stream = QPdfStream::from(object);
        let data = stream.get_data(StreamDecodeLevel::All).unwrap();
        // Without content there is no address that could be read.
        let data = if data.is_empty() { &[][..] } else { &data[..] };
        let about = stream.get_dictionary().to_string();
        format!("{about} {}", String::from_utf8_lossy(data))
    });
    texts.collect::<Vec<_>>().join("\n")
}

fn part(page: u32, text: &str) -> StampPart {
    StampPart {
        page,
        text: text.into(),
        image: None,
        font: Font::Sans,
        is_bold: false,
        color: "#336699".into(),
        opacity: 0.25,
        matrix: [9.0, 0.0, 0.0, 9.0, 40.0, 20.0],
        is_behind: false,
    }
}

fn stamp(kind: StampKind, settings: &str, parts: Vec<StampPart>) -> Stamp {
    Stamp {
        kind,
        settings: Some(settings.into()),
        parts,
    }
}

fn stamps(stamps: Vec<Stamp>) -> Changes {
    Changes {
        stamps,
        ..Changes::default()
    }
}

/// The words of numbers are written as hexadecimal numbers.
fn hex(words: &str) -> String {
    words.bytes().map(|byte| format!("{byte:02x}")).collect()
}

fn copy(page: u32, without: &[&str]) -> Added {
    let without = without.iter().map(|&id| id.into()).collect();
    Added::Copy { page, without }
}

#[test]
fn a_copy_does_not_get_marks_that_were_removed() {
    let desk = Desk::new();
    let mark = |id: &str| {
        format!("<< /Type /Annot /Subtype /Text /NM ({id}) /Contents ({id}) /Rect [0 0 9 9] >>")
    };
    let answer =
        "<< /Type /Annot /Subtype /Text /IRT 100 0 R /Contents (secret) /Rect [0 0 9 9] >>";
    let marks = [mark("gone"), mark("kept"), answer.to_owned()];
    let marks: Vec<_> = marks.iter().map(String::as_str).collect();
    let file = pdf("a", &["/Annots [100 0 R 101 0 R 102 0 R]"], &marks, "");
    let id = desk.open("a.pdf", &file);
    let changes = Changes {
        operations: vec![Operation::Remove { id: "gone".into() }],
        added: vec![copy(1, &["gone"]), copy(1, &[])],
        order: order(&[(1, 0), (2, 0), (3, 0)]),
        ..Changes::default()
    };
    let after = desk.saved(id, changes);
    let counts: Vec<_> = after
        .get_pages()
        .unwrap()
        .iter()
        .map(|page| QPdfArray::from(page.get("/Annots").unwrap()).len())
        .collect();
    assert_eq!(counts, [1, 1, 3]);
}

#[test]
fn a_copy_of_a_page_is_a_page_of_its_own() {
    let desk = Desk::new();
    let id = desk.open("a.pdf", &report());
    let changes = Changes {
        added: vec![copy(1, &[]), copy(2, &[])],
        order: order(&[(1, 0), (5, 1), (2, 0), (6, 0), (3, 0), (4, 0)]),
        ..Changes::default()
    };
    let after = desk.saved(id, changes);
    let found = pages(&after);
    assert_eq!(found[..4], ["a 1", "a 1 turned 90", "a 2", "a 2"]);
    let all = after.get_pages().unwrap();
    // The same content is there once.
    let content_of = |at: usize| all[at].get("/Contents").unwrap().get_id();
    assert_eq!(content_of(0), content_of(1));
    // The link of the copy leads to the same page as before.
    let link = |at: usize| QPdfArray::from(all[at].get("/Annots").unwrap()).get(0);
    let link = QPdfDictionary::from(link(1).unwrap());
    let place = QPdfArray::from(link.get("/Dest").unwrap()).get(0).unwrap();
    assert_eq!(place.get_id(), all[4].get_id());
    // Fields are not shared as one object.
    let field = |at: usize| QPdfArray::from(all[at].get("/Annots").unwrap()).get(0);
    assert_ne!(field(2).unwrap().get_id(), field(3).unwrap().get_id());

    let wrong = Changes {
        added: vec![copy(9, &[])],
        order: order(&[(1, 0), (5, 0)]),
        ..Changes::default()
    };
    let target = desk.path("wrong.pdf");
    let result = desk.documents.save(&desk.helper, id, None, wrong, &target);
    assert_eq!(result.unwrap_err().code(), "INTERNAL");
}

#[test]
fn a_cropped_page_keeps_what_is_outside() {
    let desk = Desk::new();
    let file = pdf("a", &["", "/CropBox [0 0 300 9000]"], &[], "");
    let id = desk.open("a.pdf", &file);
    let reading = desk.documents.read_marks(&desk.helper, id, None).unwrap();
    assert_eq!(reading.wider.len(), 1);
    assert_eq!(reading.wider[0].page, 2);
    assert_eq!(reading.wider[0].rect, [0.0, 0.0, 600.0, 800.0]);

    let cropped = |crop: [f64; 4]| Changes {
        order: Some(vec![
            Placed {
                page: 1,
                turns: 0,
                crop: Some(crop),
            },
            Placed {
                page: 2,
                turns: 0,
                crop: Some([0.0, 0.0, 600.0, 800.0]),
            },
        ]),
        ..Changes::default()
    };
    // More than the page is not possible.
    let after = desk.saved(id, cropped([50.0, 60.0, 500.5, 1000.0]));
    let boxes: Vec<_> = after
        .get_pages()
        .unwrap()
        .iter()
        .map(|page| QPdfArray::from(page.get("/CropBox").unwrap()))
        .map(|list| {
            list.iter()
                .map(|n| QPdfScalar::from(n).as_f64())
                .collect::<Vec<_>>()
        })
        .collect();
    assert_eq!(boxes[0], [50.0, 60.0, 500.5, 800.0]);
    assert_eq!(boxes[1], [0.0, 0.0, 600.0, 800.0]);
    assert_eq!(pages(&after), ["a 1", "a 2"]);

    for nothing in [[700.0, 0.0, 800.0, 100.0], [10.0, 10.0, 10.0, 90.0]] {
        let target = desk.path("wrong.pdf");
        let changes = cropped(nothing);
        let result = desk
            .documents
            .save(&desk.helper, id, None, changes, &target);
        assert_eq!(result.unwrap_err().code(), "INTERNAL");
    }
}

#[test]
fn what_was_added_to_pages_is_found_changed_and_taken_out() {
    let desk = Desk::new();
    let id = desk.open("a.pdf", &pdf("a", &["", "", ""], &[], ""));
    let mut behind = part(2, "DRAFT");
    behind.is_behind = true;
    let first = desk.saved(
        id,
        stamps(vec![
            stamp(
                StampKind::Numbers,
                "{\"start\":1}",
                vec![part(1, "one"), part(2, "two"), part(3, "three")],
            ),
            stamp(StampKind::Watermark, "ক", vec![behind]),
        ]),
    );
    let all = everything(&first);
    for words in ["one", "two", "three", "DRAFT"] {
        assert_eq!(all.matches(&hex(words)).count(), 1, "{words}");
    }
    // Both are after the page, so that the picture of a scan does not hide the watermark.
    let second = content(&first, 2);
    assert_eq!(second.matches(" Do").count(), 2);
    assert!(second.find("(a 2)").unwrap() < second.find(" Do").unwrap());
    // Only the watermark is mixed with the page, as if it was below it.
    assert_eq!(all.matches("/BM /Multiply").count(), 1);

    // Open what was saved.
    let id = desk.open("again.pdf", &fs::read(desk.path("after.pdf")).unwrap());
    let read = |id| desk.documents.read_marks(&desk.helper, id, None).unwrap();
    let found = read(id).stamps;
    assert_eq!(found.len(), 2);
    assert_eq!(found[0].kind, StampKind::Numbers);
    assert_eq!(found[0].settings, "{\"start\":1}");
    assert!(found[0].layer.as_ref().unwrap().ends_with('R'));
    assert_eq!(found[1].settings, "ক");

    // Change one, and take the other one out.
    let gone = Stamp {
        kind: StampKind::Watermark,
        settings: None,
        parts: vec![],
    };
    let numbers = stamp(StampKind::Numbers, "new", vec![part(3, "drei")]);
    let target = desk.path("second.pdf");
    let changes = stamps(vec![numbers, gone]);
    desk.documents
        .save(&desk.helper, id, None, changes, &target)
        .unwrap();
    let second = QPdf::read_from_memory(fs::read(&target).unwrap()).unwrap();
    let all = everything(&second);
    for words in ["one", "two", "three", "DRAFT"] {
        assert!(!all.contains(&hex(words)), "{words}");
    }
    assert!(all.contains(&hex("drei")));
    assert_eq!(content(&second, 1).trim(), "(a 1) Tj");

    // Without the last one nothing of PhReader is left.
    let other = Desk::new();
    let id = other.open("a.pdf", &fs::read(target).unwrap());
    let reading = other.documents.read_marks(&other.helper, id, None).unwrap();
    assert_eq!(reading.stamps[0].settings, "new");
    let gone = Stamp {
        kind: StampKind::Numbers,
        settings: None,
        parts: vec![],
    };
    let third = other.saved(id, stamps(vec![gone]));
    let all = everything(&third);
    assert!(!all.contains("PhReader") && !all.contains("OCG"), "{all}");
    assert_eq!(pages(&third), ["a 1", "a 2", "a 3"]);
}

#[test]
fn a_file_with_layers_keeps_them() {
    let desk = Desk::new();
    let file = pdf(
        "a",
        &[""],
        &["<< /Type /OCG /Name (Own) >>"],
        "/OCProperties << /OCGs [100 0 R] /D << /Order [100 0 R] /BaseState /OFF >> >>",
    );
    let id = desk.open("a.pdf", &file);
    let header = |parts| stamp(StampKind::Header, "x", parts);
    let after = desk.saved(id, stamps(vec![header(vec![part(1, "top")])]));
    let layers = at(&after.get_root().unwrap(), &["/OCProperties"]);
    assert_eq!(QPdfArray::from(layers.get("/OCGs").unwrap()).len(), 2);
    let usual = at(&layers, &["/D"]);
    assert_eq!(QPdfArray::from(usual.get("/Order").unwrap()).len(), 1);
    // It is visible even where layers are usually not.
    assert_eq!(QPdfArray::from(usual.get("/ON").unwrap()).len(), 1);
}

#[test]
fn a_stamp_that_cannot_be_written_changes_nothing() {
    let desk = Desk::new();
    let id = desk.open("a.pdf", &pdf("a", &[""], &[], ""));
    let faults: [fn(&mut StampPart); 6] = [
        |part| part.page = 2,
        |part| part.text = "ক".into(),
        |part| part.color = "red".into(),
        |part| part.opacity = 2.0,
        |part| part.matrix[4] = 1e9,
        |part| part.image = Some("missing".into()),
    ];
    for (number, fault) in faults.into_iter().enumerate() {
        let mut wrong = part(1, "fine");
        fault(&mut wrong);
        let changes = stamps(vec![stamp(StampKind::Header, "x", vec![wrong])]);
        let target = desk.path("after.pdf");
        let result = desk
            .documents
            .save(&desk.helper, id, None, changes, &target);
        assert_eq!(result.unwrap_err().code(), "INTERNAL", "{number}");
    }
    assert_eq!(desk.files(), ["a.pdf"]);
}

#[test]
fn a_new_file_does_not_say_that_its_stamps_can_be_changed() {
    let desk = Desk::new();
    let id = desk.open("a.pdf", &pdf("a", &["", ""], &[], ""));
    let parts = vec![part(1, "one"), part(2, "two")];
    let mut from = take(id, &[2], None);
    from.source.changes = stamps(vec![stamp(StampKind::Numbers, "x", parts.clone())]);
    let new = desk.collected(vec![from], false);
    let all = everything(&new);
    assert!(all.contains(&hex("two")) && !all.contains(&hex("one")));
    assert!(!all.contains("PhReaderPart /Numbers"), "{all}");
    assert!(!all.contains("PieceInfo"));

    // Nor does a document of which something was taken out.
    let file = String::from_utf8(pdf("a", &["", ""], &[], "")).unwrap();
    let file = file
        .replace("(a 1) Tj", "0 0 9 rg")
        .replace("(a 2) Tj", "0 0 9 rg");
    let id = desk.open("b.pdf", file.as_bytes());
    let mut source = source(id);
    source.changes = stamps(vec![stamp(StampKind::Numbers, "x", parts)]);
    let redaction = Redaction {
        places: vec![Place {
            page: 1,
            rect: [30.0, 10.0, 200.0, 40.0],
        }],
        ..Redaction::default()
    };
    let (path, removed) = desk
        .documents
        .redact(&desk.helper, source, redaction)
        .unwrap()
        .unwrap();
    assert_eq!(removed.letters, 3);
    let after = QPdf::read_from_memory(fs::read(&path).unwrap()).unwrap();
    let all = everything(&after);
    assert!(!all.contains(&hex("one")) && all.contains(&hex("two")));
    assert!(!all.contains("PieceInfo"));
}
