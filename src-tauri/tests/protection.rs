//! Gives real files passwords and permissions, changes them and takes them away, with the real helper
//! program.

// A failed step is a failed test.
#![allow(clippy::unwrap_used)]

use std::fs;
use std::path::PathBuf;
use std::time::Duration;

use ph_reader_lib::documents::{Documents, Source};
use ph_reader_lib::errors::AppError;
use ph_reader_lib::helper::pages::Placed;
use ph_reader_lib::helper::protection::{Encryption, Permissions, Protection, Wanted};
use ph_reader_lib::helper::{Changes, Helper};
use tempfile::TempDir;

const PLAIN: &[u8] = include_bytes!("../../tests/fixtures/form.pdf");
const OLD: &[u8] = include_bytes!("../../tests/fixtures/owner-password-is-owner.pdf");

const EVERYTHING: Permissions = Permissions {
    print: true,
    copy: true,
    comment: true,
    fill: true,
    change: true,
};
const ONLY_FILL: Permissions = Permissions {
    print: false,
    copy: false,
    comment: false,
    fill: true,
    change: false,
};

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

    fn inspect(&self, id: u32, password: Option<&str>) -> Option<Protection> {
        let password = password.map(Into::into);
        self.documents.inspect(&self.helper, id, password).unwrap()
    }

    /// Protects a document and opens the new file.
    fn protect(
        &self,
        id: u32,
        password: Option<&str>,
        wanted: Wanted,
        name: &str,
    ) -> Result<u32, AppError> {
        let source = Source {
            id,
            password: password.map(Into::into),
            changes: Changes::default(),
        };
        self.documents
            .protect(&self.helper, source, wanted, &self.path(name))?;
        Ok(self.open(name))
    }
}

fn wanted(password: Option<&str>, permissions: Permissions, owner: Option<&str>) -> Wanted {
    Wanted {
        password: password.map(Into::into),
        permissions,
        owner_password: owner.map(Into::into),
    }
}

#[test]
fn gives_changes_and_takes_away_a_password() {
    let desk = Desk::new();
    let plain = desk.add("plain.pdf", PLAIN);
    let found = desk.inspect(plain, None).unwrap();
    assert_eq!(found.encryption, Encryption::None);
    assert!(found.may_change && !found.needs_password);

    // A password can have letters of every language.
    let first = "গোপন কথা";
    let one = desk
        .protect(plain, None, wanted(Some(first), EVERYTHING, None), "1.pdf")
        .unwrap();
    assert_eq!(fs::read(desk.path("plain.pdf")).unwrap(), PLAIN);
    assert_eq!(desk.inspect(one, None), None);
    assert_eq!(desk.inspect(one, Some("wrong")), None);
    let found = desk.inspect(one, Some(first)).unwrap();
    assert_eq!(found.encryption, Encryption::Aes256);
    assert_eq!(found.permissions, EVERYTHING);
    assert!(found.may_change && found.needs_password);

    let two = wanted(Some("second"), EVERYTHING, None);
    let two = desk.protect(one, Some(first), two, "2.pdf").unwrap();
    assert_eq!(desk.inspect(two, Some(first)), None);
    assert!(desk.inspect(two, Some("second")).is_some());

    let three = wanted(None, EVERYTHING, None);
    let three = desk.protect(two, Some("second"), three, "3.pdf").unwrap();
    let found = desk.inspect(three, None).unwrap();
    assert_eq!(found.encryption, Encryption::None);
}

#[test]
fn only_the_owner_changes_permissions() {
    let desk = Desk::new();
    let plain = desk.add("plain.pdf", PLAIN);
    for (name, password) in [("both.pdf", Some("open")), ("free.pdf", None)] {
        let limited = wanted(password, ONLY_FILL, Some("owner"));
        let id = desk.protect(plain, None, limited, name).unwrap();
        let found = desk.inspect(id, password).unwrap();
        assert_eq!(found.permissions, ONLY_FILL);
        assert_eq!(found.needs_password, password.is_some());
        assert!(!found.is_owner && !found.may_change);
        let found = desk.inspect(id, Some("owner")).unwrap();
        assert!(found.is_owner && found.may_change);

        let free = || wanted(None, EVERYTHING, None);
        let result = desk.protect(id, password, free(), "no.pdf");
        assert_eq!(result.unwrap_err().code(), "PDF_NOT_EDITABLE");
        assert!(!desk.path("no.pdf").exists());
        let new = format!("free {name}");
        let id = desk.protect(id, Some("owner"), free(), &new).unwrap();
        let found = desk.inspect(id, None).unwrap();
        assert_eq!(found.permissions, EVERYTHING);
    }
}

#[test]
fn reads_and_replaces_old_encryption() {
    let desk = Desk::new();
    let old = desk.add("old.pdf", OLD);
    let found = desk.inspect(old, None).unwrap();
    assert_eq!(found.encryption, Encryption::Rc4);
    assert!(!found.permissions.print && !found.permissions.change && found.permissions.copy);
    assert!(!found.needs_password && !found.may_change);
    assert_eq!(desk.inspect(old, Some("wrong")), None);
    assert!(desk.inspect(old, Some("owner")).unwrap().may_change);
    let new = wanted(Some("new"), EVERYTHING, None);
    let new = desk.protect(old, Some("owner"), new, "new.pdf").unwrap();
    let found = desk.inspect(new, Some("new")).unwrap();
    assert_eq!(found.encryption, Encryption::Aes256);
}

#[test]
fn refuses_what_would_not_protect() {
    let desk = Desk::new();
    let id = desk.add("plain.pdf", PLAIN);
    let long = "a".repeat(128);
    for wish in [
        wanted(Some(""), EVERYTHING, None),
        wanted(Some(&long), EVERYTHING, None),
        wanted(Some("a\0b"), EVERYTHING, None),
        wanted(Some("open"), ONLY_FILL, None),
        wanted(Some("open"), ONLY_FILL, Some("open")),
        wanted(None, ONLY_FILL, Some("")),
    ] {
        let result = desk.protect(id, None, wish, "new.pdf");
        assert_eq!(result.unwrap_err().code(), "INTERNAL");
        assert!(!desk.path("new.pdf").exists());
    }
    // Never in the place of an open document, also not of this one.
    let result = desk.protect(id, None, wanted(None, EVERYTHING, None), "plain.pdf");
    assert_eq!(result.unwrap_err().code(), "FILE_NOT_SAVED");
}

#[test]
fn keeps_what_was_changed_in_the_document() {
    let desk = Desk::new();
    let id = desk.add("old.pdf", OLD);
    let source = Source {
        id,
        password: Some("owner".into()),
        changes: Changes {
            order: Some(vec![Placed {
                page: 2,
                turns: 1,
                crop: None,
            }]),
            ..Changes::default()
        },
    };
    let target = desk.path("new.pdf");
    let secret = wanted(Some("open"), EVERYTHING, None);
    desk.documents
        .protect(&desk.helper, source, secret, &target)
        .unwrap();
    let new = qpdf::QPdf::read_encrypted(target, "open").unwrap();
    assert_eq!(new.get_num_pages().unwrap(), 1);
}
