//! Reads, changes and saves the marks of real files with the real helper program.

// A failed step is a failed test.
#![allow(clippy::unwrap_used)]

use std::fs;
use std::path::{Path, PathBuf};
use std::time::Duration;

use ph_reader_lib::documents::{Document, Documents};
use ph_reader_lib::errors::AppError;
use ph_reader_lib::helper::Helper;
use ph_reader_lib::helper::marks::{Kind, Mark, Operation, Reply};
use tempfile::TempDir;

const HELPER: &str = env!("CARGO_BIN_EXE_ph-reader-helper");
const AT: &str = "2026-12-23T10:12:00Z";

/// An open document in a folder of its own.
struct Desk {
    folder: TempDir,
    helper: Helper,
    documents: Documents,
    document: Document,
    password: Option<String>,
}

impl Desk {
    fn new(pdf: &[u8]) -> Self {
        let folder = tempfile::tempdir().unwrap();
        let path = folder.path().join("a.pdf");
        fs::write(&path, pdf).unwrap();
        let documents = Documents::default();
        let document = documents.open(&[path]).documents.remove(0);
        Self {
            folder,
            helper: Helper::at(HELPER, Duration::from_secs(60)),
            documents,
            document,
            password: None,
        }
    }

    fn path(&self, name: &str) -> PathBuf {
        self.folder.path().join(name)
    }

    fn marks(&self, document: &Document) -> Vec<Mark> {
        let password = self.password.clone();
        let reading = self
            .documents
            .read_marks(&self.helper, document.id, password);
        reading.unwrap().marks
    }

    fn save(&self, operations: Vec<Operation>, target: &Path) -> Result<Document, AppError> {
        let password = self.password.clone();
        self.documents
            .save(&self.helper, self.document.id, password, operations, target)
    }

    /// Saves to a new file and gives the marks in it.
    fn after(&self, operations: Vec<Operation>) -> Vec<Mark> {
        self.save(operations, &self.path("after.pdf")).unwrap();
        self.marks_in("after.pdf")
    }

    /// Opens a file like another window would and gives its marks without the numbers of objects.
    fn marks_in(&self, name: &str) -> Vec<Mark> {
        let document = Documents::default();
        let id = document.open(&[self.path(name)]).documents[0].id;
        let reading = document.read_marks(&self.helper, id, self.password.clone());
        let mut marks = reading.unwrap().marks;
        for mark in &mut marks {
            assert!(mark.object.take().is_some());
        }
        marks
    }

    /// Names of everything in the folder, to find what was left behind.
    fn files(&self) -> Vec<String> {
        let mut names: Vec<_> = fs::read_dir(self.folder.path())
            .unwrap()
            .map(|entry| entry.unwrap().file_name().into_string().unwrap())
            .collect();
        names.sort();
        names
    }
}

/// Makes a PDF of one page per entry: what the page has besides its size, and its annotations, which
/// are objects from 100 on.
fn pdf(pages: &[&str], annotations: &[&str], root: &str) -> Vec<u8> {
    let mut objects = vec![(1, format!("<< /Type /Catalog /Pages 2 0 R {root} >>"))];
    let numbers = 3..3 + pages.len();
    let kids: String = numbers.clone().map(|id| format!("{id} 0 R ")).collect();
    let count = pages.len();
    let tree = format!("<< /Type /Pages /Kids [{kids}] /Count {count} >>");
    objects.push((2, tree));
    for (id, page) in numbers.zip(pages) {
        let page = format!(
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << >> {page} >>"
        );
        objects.push((id, page));
    }
    for (id, annotation) in (100..).zip(annotations) {
        objects.push((id, format!("<< /Type /Annot {annotation} >>")));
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

fn mark(id: &str, kind: Kind) -> Mark {
    let is_text = matches!(
        kind,
        Kind::Highlight | Kind::Underline | Kind::StrikeThrough
    );
    let has_line = matches!(kind, Kind::Line | Kind::Arrow);
    let has_words = matches!(kind, Kind::TextBox | Kind::Stamp);
    Mark {
        id: format!("phr-{id}"),
        object: None,
        page: 1,
        turns: 0,
        kind,
        rect: [100.0, 200.0, 300.0, 250.0],
        quads: is_text
            .then_some([100.0, 250.0, 300.0, 250.0, 100.0, 200.0, 300.0, 200.0])
            .into_iter()
            .collect(),
        strokes: (kind == Kind::Drawing)
            .then(|| vec![100.0, 200.0, 180.5, 250.0, 300.0, 210.0])
            .into_iter()
            .collect(),
        line: has_line.then_some([100.0, 200.0, 300.0, 250.0]),
        color: "#ffe36e".into(),
        width: 2.0,
        font_size: if has_words { 14.0 } else { 0.0 },
        lines: if has_words {
            vec!["Café".into()]
        } else {
            Vec::new()
        },
        text_width: 40.0,
        text: "Café মন্তব্য\nsecond line".into(),
        author: "জাহিদ".into(),
        created: AT.into(),
        replies: Vec::new(),
        is_resolved: false,
        is_locked: false,
    }
}

fn reply(id: &str, text: &str, created: &str) -> Reply {
    Reply {
        id: id.into(),
        author: "Ana".into(),
        created: created.into(),
        text: text.into(),
    }
}

#[test]
fn every_kind_of_mark_is_the_same_after_saving() {
    let kinds = [
        Kind::Highlight,
        Kind::Underline,
        Kind::StrikeThrough,
        Kind::Note,
        Kind::TextBox,
        Kind::Drawing,
        Kind::Rectangle,
        Kind::Ellipse,
        Kind::Line,
        Kind::Arrow,
        Kind::Stamp,
    ];
    let desk = Desk::new(&pdf(&["", "/Rotate 90"], &[], ""));
    assert_eq!(desk.marks(&desk.document), []);
    for page in [1, 2] {
        let marks: Vec<_> = (0..)
            .zip(kinds)
            .map(|(index, kind)| Mark {
                page,
                turns: page - 1,
                ..mark(&format!("{index}"), kind)
            })
            .collect();
        let operations = marks.iter().cloned();
        let operations = operations.map(|mark| Operation::Add { mark }).collect();
        let mut expected = marks;
        for mark in &mut expected {
            // These are not needed again: the interface breaks the words itself.
            mark.text_width = 0.0;
            if mark.kind == Kind::TextBox {
                mark.lines.clear();
            } else {
                mark.font_size = 0.0;
            }
        }
        assert_eq!(desk.after(operations), expected);
    }
}

#[test]
fn a_mark_can_be_changed_answered_resolved_and_removed() {
    let desk = Desk::new(&pdf(&[""], &[], ""));
    let first = mark("1", Kind::Rectangle);
    let moved = Mark {
        rect: [10.0, 20.0, 30.0, 40.0],
        color: "#ff0000".into(),
        ..first.clone()
    };
    let id = || first.id.clone();
    let resolve = |is_resolved, at: &str, state: &str| Operation::SetResolved {
        id: id(),
        is_resolved,
        author: "Ana".into(),
        at: at.into(),
        state_id: state.into(),
    };
    let mut operations = vec![
        Operation::Add {
            mark: first.clone(),
        },
        Operation::Change {
            mark: moved.clone(),
            at: "2026-12-23T11:00:00Z".into(),
        },
        Operation::AddReply {
            id: id(),
            reply: reply("phr-b", "second", "2026-12-23T12:00:00Z"),
        },
        Operation::AddReply {
            id: id(),
            reply: reply("phr-a", "first", "2026-12-23T11:30:00Z"),
        },
        resolve(true, "2026-12-23T13:00:00Z", "phr-s1"),
    ];
    let expected = Mark {
        text_width: 0.0,
        replies: vec![
            reply("phr-a", "first", "2026-12-23T11:30:00Z"),
            reply("phr-b", "second", "2026-12-23T12:00:00Z"),
        ],
        is_resolved: true,
        ..moved
    };
    assert_eq!(
        desk.after(operations.clone()),
        std::slice::from_ref(&expected)
    );

    operations.push(resolve(false, "2026-12-23T14:00:00Z", "phr-s2"));
    operations.push(Operation::RemoveReply {
        id: id(),
        reply_id: "phr-b".into(),
    });
    let marks = desk.after(operations.clone());
    assert!(!marks[0].is_resolved);
    assert_eq!(marks[0].replies, expected.replies[..1]);

    operations.push(Operation::Remove { id: id() });
    assert_eq!(desk.after(operations), []);
    let left = fs::read(desk.path("after.pdf")).unwrap();
    assert!(!String::from_utf8_lossy(&left).contains("/IRT"));
}

#[test]
fn marks_of_other_programs_are_kept_as_they_are() {
    let annotations = [
        "/Subtype /Highlight /Rect [300 250 100 200] /QuadPoints [100 250 300 250 100 200 300 200] \
         /C [1 1 0] /NM (h) /T (Ana) /Contents (Look\\rhere) /M (D:20261223161200+06'00') \
         /Popup 101 0 R /Strange (kept) /F 4",
        "/Subtype /Popup /Parent 100 0 R /Rect [0 0 10 10]",
        "/Subtype /Text /Rect [0 0 10 10] /IRT 100 0 R /NM (r) /T (Ben) /Contents (Yes)",
        "/Subtype /Text /Rect [0 0 10 10] /IRT 102 0 R /State (Completed) /StateModel (Review)",
        "/Subtype /3D /Rect [0 0 10 10] /F 64",
        "/Subtype /Link /Rect [0 0 10 10]",
        "/Subtype /Polygon /Rect [0 0 10 10] /NM (h) /Vertices [0 0 5 5 10 0]",
    ];
    let desk = Desk::new(&pdf(
        &["/Annots [100 0 R 101 0 R 102 0 R 103 0 R 104 0 R 105 0 R 106 0 R]"],
        &annotations,
        "",
    ));
    let objects: Vec<_> = (desk.marks(&desk.document).into_iter())
        .filter_map(|mark| mark.object)
        .collect();
    assert_eq!(objects, ["100R", "104R", "106R"]);
    let marks = desk.marks_in("a.pdf");
    let ids: Vec<_> = marks.iter().map(|mark| (&*mark.id, mark.kind)).collect();
    assert_eq!(
        ids,
        [
            ("h", Kind::Highlight),
            ("p1-4", Kind::Hidden),
            ("p1-6", Kind::Other)
        ]
    );
    assert_eq!(marks[0].rect, [100.0, 200.0, 300.0, 250.0]);
    assert_eq!(marks[0].text, "Look\nhere");
    assert_eq!(marks[0].created, AT);
    assert!(marks[0].is_resolved, "an answer to the answer counts");
    assert_eq!(marks[0].replies.len(), 1);
    assert!(marks[1].is_locked);

    let set = Operation::SetText {
        id: "h".into(),
        text: "নতুন".into(),
        at: AT.into(),
    };
    let changed = desk.after(vec![set]);
    assert_eq!(changed[0].text, "নতুন");
    assert_eq!(changed[1..], marks[1..]);
    let bytes = fs::read(desk.path("after.pdf")).unwrap();
    assert!(String::from_utf8_lossy(&bytes).contains("(kept)"));

    let remove = Operation::Remove { id: "h".into() };
    let kinds: Vec<_> = desk
        .after(vec![remove])
        .iter()
        .map(|mark| mark.kind)
        .collect();
    assert_eq!(kinds, [Kind::Hidden, Kind::Other]);
    let bytes = fs::read(desk.path("after.pdf")).unwrap();
    assert!(!String::from_utf8_lossy(&bytes).contains("/Popup"));

    let change = Operation::Change {
        mark: marks[0].clone(),
        at: AT.into(),
    };
    let error = desk.save(vec![change], &desk.path("b.pdf")).unwrap_err();
    assert_eq!(error.code(), "INTERNAL");
}

#[test]
fn answers_in_a_circle_do_not_stop_it() {
    let desk = Desk::new(&pdf(
        &["/Annots [100 0 R 101 0 R]"],
        &[
            "/Subtype /Text /Rect [0 0 9 9] /IRT 101 0 R /NM (a)",
            "/Subtype /Text /Rect [0 0 9 9] /IRT 100 0 R /NM (b)",
        ],
        "",
    ));
    assert!(!desk.marks(&desk.document).is_empty());
    let remove = Operation::Remove { id: "a".into() };
    assert_eq!(desk.after(vec![remove]), []);
}

#[test]
fn finds_a_signature() {
    for (flags, is_signed) in [
        ("", false),
        ("/AcroForm << /Fields [] /SigFlags 3 >>", true),
    ] {
        let desk = Desk::new(&pdf(&[""], &[], flags));
        let reading = desk
            .documents
            .read_marks(&desk.helper, desk.document.id, None);
        assert_eq!(reading.unwrap().is_signed, is_signed);
    }
}

#[test]
fn a_protected_document_stays_protected() {
    let fixture = "../tests/fixtures/password-is-open-sesame.pdf";
    let mut desk = Desk::new(&fs::read(fixture).unwrap());
    let error = desk
        .documents
        .read_marks(&desk.helper, desk.document.id, None)
        .unwrap_err();
    assert_eq!(error.code(), "PDF_NOT_EDITABLE");
    desk.password = Some("open sesame".into());
    let add = Operation::Add {
        mark: mark("1", Kind::Note),
    };
    assert_eq!(desk.after(vec![add]).len(), 1);
    let bytes = fs::read(desk.path("after.pdf")).unwrap();
    assert!(String::from_utf8_lossy(&bytes).contains("/Encrypt"));
    let others = Documents::default();
    let copy = others.open(&[desk.path("after.pdf")]).documents[0].id;
    others.read_marks(&desk.helper, copy, None).unwrap_err();
}

#[test]
fn replaces_the_file_only_when_nobody_else_changed_it() {
    let desk = Desk::new(&pdf(&[""], &[], ""));
    let add = |id: &str| Operation::Add {
        mark: mark(id, Kind::Note),
    };
    let path = desk.path("a.pdf");
    let before = fs::read(&path).unwrap();
    let saved = desk.save(vec![add("1")], &path).unwrap();
    assert_eq!(saved, desk.document);
    assert_eq!(desk.marks_in("a.pdf").len(), 1);
    assert_eq!(desk.files(), ["a.pdf"]);
    // Every save starts from what was opened, so a change that was undone is gone.
    let size = desk.document.size;
    assert_eq!(desk.documents.read(saved.id, 0, size).unwrap(), before);
    desk.save(vec![add("2"), add("3")], &path).unwrap();
    assert_eq!(desk.marks_in("a.pdf").len(), 2);
    desk.save(Vec::new(), &path).unwrap();
    assert_eq!(desk.marks_in("a.pdf"), []);

    let theirs = pdf(&["", ""], &[], "");
    fs::write(&path, &theirs).unwrap();
    let error = desk.save(vec![add("1")], &path).unwrap_err();
    assert_eq!(error.code(), "FILE_CHANGED");
    assert_eq!(fs::read(&path).unwrap(), theirs);
    assert_eq!(desk.files(), ["a.pdf"]);

    // From now on the document is the copy.
    let copy = desk.save(vec![add("1")], &desk.path("copy.pdf")).unwrap();
    assert_eq!((copy.id, &*copy.name), (saved.id, "copy.pdf"));
    desk.save(vec![add("1"), add("2")], &desk.path("copy.pdf"))
        .unwrap();
    let other = desk.documents.open(&[path]).documents.remove(0);
    assert_ne!(other.id, copy.id);
    // The other document is open there, and its changes would be lost.
    let error = desk.save(Vec::new(), &desk.path("a.pdf")).unwrap_err();
    assert_eq!(error.code(), "FILE_NOT_SAVED");
}

#[test]
fn a_file_that_is_read_only_stays_as_it_is() {
    let desk = Desk::new(&pdf(&[""], &[], ""));
    let path = desk.path("a.pdf");
    let mut permissions = fs::metadata(&path).unwrap().permissions();
    permissions.set_readonly(true);
    fs::set_permissions(&path, permissions).unwrap();
    let error = desk.save(Vec::new(), &path).unwrap_err();
    assert_eq!(error.code(), "FILE_NOT_SAVED");
    assert_eq!(desk.files(), ["a.pdf"]);
}

#[test]
fn a_preview_is_gone_when_it_is_closed() {
    let desk = Desk::new(&pdf(&[""], &[], ""));
    let add = Operation::Add {
        mark: mark("1", Kind::Note),
    };
    let preview = desk
        .documents
        .preview(&desk.helper, desk.document.id, None, vec![add])
        .unwrap();
    assert_eq!(preview.name, "a.pdf");
    assert_eq!(desk.marks(&preview).len(), 1);
    let (path, _) = desk.documents.file_of(preview.id).unwrap();
    assert!(path.exists());
    desk.documents.close(preview.id);
    assert!(!path.exists());
}

/// Whatever goes wrong with the helper, the file is as before and nothing is left behind.
#[test]
fn a_failure_changes_nothing() {
    let original = pdf(&[""], &[], "");
    let add = Operation::Add {
        mark: mark("1", Kind::Note),
    };
    let missing = Helper::at("no such program", Duration::from_secs(5));
    let impatient = Helper::at(HELPER, Duration::ZERO);
    // Programs that end without an answer, or with another one.
    let others: &[&str] = if cfg!(unix) {
        &["/bin/false", "/bin/pwd"]
    } else {
        &[]
    };
    let others = others
        .iter()
        .map(|other| Helper::at(other, Duration::from_secs(5)));
    let helpers = [missing, impatient].into_iter().chain(others);
    for helper in helpers {
        let desk = Desk {
            helper,
            ..Desk::new(&original)
        };
        let path = desk.path("a.pdf");
        let error = desk.save(vec![add.clone()], &path).unwrap_err();
        assert_eq!(error.code(), "ENGINE_FAILED");
        assert_eq!(fs::read(&path).unwrap(), original);
        assert_eq!(desk.files(), ["a.pdf"]);
    }

    let desk = Desk::new(&original);
    let bad = [
        Mark {
            id: "foreign".into(),
            ..mark("1", Kind::Note)
        },
        Mark {
            page: 9,
            ..mark("1", Kind::Note)
        },
        Mark {
            lines: vec!["বাংলা".into()],
            ..mark("1", Kind::TextBox)
        },
        Mark {
            rect: [0.0, 0.0, 0.0, 10.0],
            ..mark("1", Kind::Rectangle)
        },
    ];
    for mark in bad {
        let error = desk.save(vec![Operation::Add { mark }], &desk.path("a.pdf"));
        assert_eq!(error.unwrap_err().code(), "INTERNAL");
    }
    let error = desk.save(vec![add], &desk.path("no folder/b.pdf"));
    assert_eq!(error.unwrap_err().code(), "FILE_NOT_SAVED");
    assert_eq!(fs::read(desk.path("a.pdf")).unwrap(), original);
    assert_eq!(desk.files(), ["a.pdf"]);

    let broken = Desk::new(b"not a PDF");
    let error = broken
        .documents
        .read_marks(&broken.helper, broken.document.id, None);
    assert_eq!(error.unwrap_err().code(), "PDF_NOT_EDITABLE");
}
