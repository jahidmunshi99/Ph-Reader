//! Changes the title, author, subject and keywords of real files and lists their fonts, with the real
//! helper program.

// A failed step is a failed test.
#![allow(clippy::unwrap_used)]

use std::fs;
use std::path::PathBuf;
use std::time::Duration;

use ph_reader_lib::documents::{Documents, Source};
use ph_reader_lib::errors::AppError;
use ph_reader_lib::helper::properties::{Description, FontKind};
use ph_reader_lib::helper::protection::Encryption;
use ph_reader_lib::helper::{Changes, Helper};
use qpdf::{QPdf, QPdfDictionary, QPdfObjectLike, QPdfStream, StreamDecodeLevel};
use tempfile::TempDir;

const FORM: &[u8] = include_bytes!("../../tests/fixtures/form.pdf");
const BENGALI: &[u8] = include_bytes!("../../tests/fixtures/bengali.pdf");
const SECRET: &[u8] = include_bytes!("../../tests/fixtures/password-is-open-sesame.pdf");
const PACKET: &str = "<x:xmpmeta xmlns:x=\"adobe:ns:meta/\">পানি</x:xmpmeta>";

/// A folder with open files.
struct Desk {
    folder: TempDir,
    helper: Helper,
    documents: Documents,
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

    fn open(&self, name: &str) -> u32 {
        self.documents.open(&[self.path(name)]).documents[0].id
    }

    fn add(&self, name: &str, pdf: &[u8]) -> u32 {
        fs::write(self.path(name), pdf).unwrap();
        self.open(name)
    }

    fn describe(
        &self,
        id: u32,
        password: Option<&str>,
        description: Description,
        name: &str,
    ) -> Result<(), AppError> {
        let source = Source {
            id,
            password: password.map(Into::into),
            changes: Changes::default(),
        };
        let target = self.path(name);
        self.documents
            .describe(&self.helper, source, description, &target)
    }
}

fn info(pdf: &QPdf) -> QPdfDictionary {
    pdf.get_trailer().unwrap().get("/Info").unwrap().into()
}

fn said(pdf: &QPdf, key: &str) -> Option<String> {
    info(pdf).get(key).map(|value| value.as_string())
}

fn at() -> String {
    "2026-12-25T10:12:00+06:00".into()
}

#[test]
fn a_new_file_says_something_else_about_itself() {
    let desk = Desk::new();
    let id = desk.add("form.pdf", FORM);
    let description = Description {
        title: Some("পানির মান ২০২৬".into()),
        author: Some("R. Hossain".into()),
        packet: Some(PACKET.into()),
        at: at(),
        ..Description::default()
    };
    desk.describe(id, None, description, "1.pdf").unwrap();
    let first = QPdf::read(desk.path("1.pdf")).unwrap();
    assert_eq!(said(&first, "/Title").as_deref(), Some("পানির মান ২০২৬"));
    assert_eq!(said(&first, "/Author").as_deref(), Some("R. Hossain"));
    let changed = said(&first, "/ModDate");
    assert_eq!(changed.as_deref(), Some("D:20261225041200Z"));
    let packet = first.get_root().unwrap().get("/Metadata").unwrap();
    let data = QPdfStream::from(packet).get_data(StreamDecodeLevel::None);
    // Programs that do not know PDF look for the packet, so it is not compressed.
    assert_eq!(&*data.unwrap(), PACKET.as_bytes());
    assert_eq!(fs::read(desk.path("form.pdf")).unwrap(), FORM);

    // What is not named stays, an empty text goes, and so does a packet that nobody can read.
    let id = desk.open("1.pdf");
    let description = Description {
        author: Some(String::new()),
        keywords: Some("water, quality".into()),
        at: at(),
        ..Description::default()
    };
    desk.describe(id, None, description, "2.pdf").unwrap();
    let second = QPdf::read(desk.path("2.pdf")).unwrap();
    assert_eq!(said(&second, "/Title").as_deref(), Some("পানির মান ২০২৬"));
    assert_eq!(said(&second, "/Author"), None);
    assert_eq!(
        said(&second, "/Keywords").as_deref(),
        Some("water, quality")
    );
    assert!(!second.get_root().unwrap().has("/Metadata"));
}

#[test]
fn a_protected_file_stays_protected() {
    let desk = Desk::new();
    let id = desk.add("secret.pdf", SECRET);
    let password = Some("open sesame");
    let description = Description {
        title: Some("Secret".into()),
        packet: Some(PACKET.into()),
        at: at(),
        ..Description::default()
    };
    desk.describe(id, password, description, "new.pdf").unwrap();
    let new = desk.open("new.pdf");
    let found = desk
        .documents
        .inspect(&desk.helper, new, password.map(Into::into));
    let found = found.unwrap().unwrap();
    assert!(found.needs_password && found.encryption != Encryption::None);
    let pdf = QPdf::read_encrypted(desk.path("new.pdf"), "open sesame").unwrap();
    assert_eq!(said(&pdf, "/Title").as_deref(), Some("Secret"));
}

#[test]
fn a_wrong_time_or_an_open_file_changes_nothing() {
    let desk = Desk::new();
    let id = desk.add("form.pdf", FORM);
    let wrong = desk.describe(id, None, Description::default(), "new.pdf");
    assert!(matches!(wrong, Err(AppError::Internal(_))));
    assert!(!desk.path("new.pdf").exists());
    let description = Description {
        at: at(),
        ..Description::default()
    };
    let same = desk.describe(id, None, description, "form.pdf");
    assert!(matches!(same, Err(AppError::FileNotSaved(_))));
    assert_eq!(fs::read(desk.path("form.pdf")).unwrap(), FORM);
}

#[test]
fn lists_the_fonts() {
    let desk = Desk::new();
    let fonts = |name: &str, pdf: &[u8], password: Option<&str>| {
        let id = desk.add(name, pdf);
        let password = password.map(Into::into);
        desk.documents.fonts(&desk.helper, id, password).unwrap()
    };
    let bengali = fonts("bengali.pdf", BENGALI, None);
    assert!(
        bengali.iter().any(|font| font.name.contains("Bengali")),
        "{bengali:?}"
    );
    assert!(
        bengali
            .iter()
            .all(|font| font.is_embedded && !font.name.contains('+'))
    );
    assert!(
        bengali
            .iter()
            .any(|font| font.kind == FontKind::TrueTypeCid)
    );
    let form = fonts("form.pdf", FORM, None);
    let helvetica = form.iter().filter(|font| font.name == "Helvetica");
    assert_eq!(
        helvetica.map(|font| font.is_embedded).collect::<Vec<_>>(),
        [false]
    );
    // Without the password nothing is read.
    let id = desk.add("secret.pdf", SECRET);
    assert!(desk.documents.fonts(&desk.helper, id, None).is_err());
}
