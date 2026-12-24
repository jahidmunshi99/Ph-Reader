//! Checks a signed file with the real helper program. What it finds in other files is tested in
//! `src/helper/signatures/tests.rs`, where a root can be trusted.

// A failed step is a failed test.
#![allow(clippy::unwrap_used, clippy::panic)]

use std::path::{Path, PathBuf};
use std::time::Duration;

use ph_reader_lib::documents::Documents;
use ph_reader_lib::helper::Helper;
use ph_reader_lib::helper::signatures::{Identity, Integrity};

fn helper() -> Helper {
    Helper::at(
        env!("CARGO_BIN_EXE_ph-reader-helper"),
        Duration::from_secs(60),
    )
}

fn open(name: &str) -> (Documents, u32) {
    let folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("../tests/fixtures/signatures");
    let path: PathBuf = folder.join(name);
    let documents = Documents::default();
    let id = documents.open(&[path]).documents[0].id;
    (documents, id)
}

#[test]
fn a_signature_is_checked_as_the_file_was_opened() {
    let (documents, id) = open("signed-commented.pdf");
    let found = documents.signatures(&helper(), id, None).unwrap();
    assert_eq!((found.signatures.len(), found.revisions.len()), (1, 2));
    let one = &found.signatures[0];
    assert_eq!(one.integrity, Integrity::Intact);
    // No computer trusts the root of the tests.
    assert_eq!(one.identity, Identity::Unknown);
    assert_eq!(one.changed.as_ref().unwrap().added, 1);
}

#[test]
fn a_protected_file_needs_its_password() {
    let (documents, id) = open("signed-protected.pdf");
    assert!(documents.signatures(&helper(), id, None).is_err());
    let password = Some("open sesame".to_owned());
    let found = documents.signatures(&helper(), id, password).unwrap();
    assert_eq!(found.signatures[0].integrity, Integrity::Intact);
}
