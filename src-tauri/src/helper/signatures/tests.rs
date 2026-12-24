//! Checks signed files that another program has made. Their certificates lead to a root that only
//! these tests trust.

// A failed step is a failed test.
#![allow(clippy::unwrap_used, clippy::panic)]

use std::collections::BTreeMap;
use std::path::PathBuf;

use tempfile::TempDir;

use super::*;

/// 1 January 2027.
const NOW: i64 = 1_798_761_600;

fn folder() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../tests/fixtures/signatures")
}

fn file(name: &str) -> Vec<u8> {
    fs::read(folder().join(format!("{name}.pdf"))).unwrap()
}

fn check_with(bytes: &[u8], roots: &[CertificateDer<'_>]) -> Signatures {
    check_locked(bytes, roots, None)
}

fn check_locked(bytes: &[u8], roots: &[CertificateDer<'_>], password: Option<&str>) -> Signatures {
    let folder = TempDir::new().unwrap();
    let path = folder.path().join("a.pdf");
    fs::write(&path, bytes).unwrap();
    let input = Input {
        path,
        password: password.map(str::to_owned),
        document: 0,
    };
    check(&input, roots, NOW).unwrap()
}

fn check_bytes(bytes: &[u8]) -> Signatures {
    let root = fs::read(folder().join("test-root.der")).unwrap();
    check_with(bytes, &[CertificateDer::from(root)])
}

fn check_file(name: &str) -> Signatures {
    check_bytes(&file(name))
}

fn find(bytes: &[u8], what: &[u8]) -> usize {
    let mut windows = bytes.windows(what.len());
    windows.position(|window| window == what).unwrap()
}

#[test]
fn reads_a_signature() {
    let found = check_file("signed");
    assert_eq!(found.revisions.len(), 1);
    assert_eq!(found.revisions[0].pages, Some(2));
    let [one] = &found.signatures[..] else {
        panic!("{found:?}");
    };
    assert_eq!(one.field, "Landlord");
    assert_eq!(one.signer, "Abdul Karim");
    assert_eq!((one.page, one.revision), (Some(1), Some(0)));
    assert_eq!(one.reason, "I agree");
    assert_eq!(one.location, "Dhaka");
    assert_eq!(one.integrity, Integrity::Intact);
    assert_eq!(one.identity, Identity::Trusted);
    assert_eq!(one.root, "PhReader test root");
    assert_eq!(one.validity, Validity::Valid);
    assert_eq!(one.stamping, Stamping::None);
    assert_eq!(one.kind, Kind::Approval);
    assert_eq!(one.changed, Some(Changed::default()));
}

#[test]
fn a_signer_without_a_known_root_is_unknown() {
    let found = check_with(&file("signed"), &[]);
    let one = &found.signatures[0];
    assert_eq!(one.integrity, Integrity::Intact);
    assert_eq!(one.identity, Identity::Unknown);
}

#[test]
fn other_ways_of_signing_are_known() {
    let one = &check_file("signed-pss").signatures[0];
    assert_eq!(one.integrity, Integrity::Intact);
    assert_eq!(one.identity, Identity::Trusted);
    // Its random part has another length. That is allowed, but it cannot be checked here.
    let one = &check_file("signed-pss-long").signatures[0];
    assert_eq!(one.integrity, Integrity::Unsupported);
}

#[test]
fn a_changed_byte_breaks_the_signature() {
    let mut bytes = file("signed");
    let place = find(&bytes, b"/MediaBox");
    bytes[place + 12] ^= 1;
    let one = &check_bytes(&bytes).signatures[0];
    assert_eq!(one.integrity, Integrity::Broken);
    // Then it says nothing about the person either.
    assert_eq!(one.identity, Identity::Unknown);
}

#[test]
fn bytes_that_are_left_out_are_found() {
    // The range says that less was signed than is there.
    let mut bytes = file("signed");
    let place = find(&bytes, b"/ByteRange [");
    let end = place + bytes[place..].iter().position(|b| *b == b']').unwrap();
    let line = String::from_utf8(bytes[place..end].to_vec()).unwrap();
    let parts: Vec<usize> = line
        .split(['[', ' '])
        .filter_map(|part| part.parse().ok())
        .collect();
    let new = format!("/ByteRange [0 {} {} {}", parts[1] - 5, parts[2], parts[3]);
    bytes[place..end].copy_from_slice(format!("{new:<width$}", width = end - place).as_bytes());
    let found = check_bytes(&bytes);
    assert_ne!(found.signatures[0].integrity, Integrity::Intact);
    assert_eq!(found.signatures[0].revision, None);
    assert_eq!(found.signatures[0].changed, None);
}

#[test]
fn a_later_comment_is_found() {
    let found = check_file("signed-commented");
    assert_eq!(found.revisions.len(), 2);
    let one = &found.signatures[0];
    assert_eq!(one.integrity, Integrity::Intact);
    let changed = one.changed.as_ref().unwrap();
    assert_eq!(found.revisions[1].changed.as_ref(), Some(changed));
    let [place] = &changed.places[..] else {
        panic!("{changed:?}");
    };
    assert_eq!((place.page, place.author.as_str()), (1, "F. Akter"));
    let expected = Changed {
        added: 1,
        places: changed.places.clone(),
        ..Changed::default()
    };
    assert_eq!(*changed, expected);
}

#[test]
fn later_content_and_properties_are_found() {
    let changed = check_file("signed-changed").signatures[0].changed.clone();
    let expected = Changed {
        pages: vec![1],
        ..Changed::default()
    };
    assert_eq!(changed, Some(expected));
    let changed = check_file("signed-title").signatures[0].changed.clone();
    let expected = Changed {
        properties: true,
        ..Changed::default()
    };
    assert_eq!(changed, Some(expected));
}

#[test]
fn a_second_signature_is_a_change_after_the_first() {
    let found = check_file("signed-twice");
    let [first, second] = &found.signatures[..] else {
        panic!("{found:?}");
    };
    assert_eq!(found.revisions.len(), 2);
    assert_eq!((first.revision, second.revision), (Some(0), Some(1)));
    assert_eq!(second.signer, "Farhana Akter");
    assert_eq!(second.integrity, Integrity::Intact);
    assert_eq!(second.identity, Identity::Trusted);
    let changed = first.changed.as_ref().unwrap();
    assert_eq!((changed.signatures, changed.fields), (1, 0));
    assert!(!changed.other, "{changed:?}");
    assert!(changed.pages.is_empty());
    assert_eq!(second.changed, Some(Changed::default()));
}

#[test]
fn a_time_service_shows_that_a_certificate_was_valid() {
    let stamped = &check_file("signed-stamped").signatures[0];
    assert_eq!(stamped.stamping, Stamping::Trusted);
    assert_eq!(stamped.time_service, "PhReader test clock");
    assert_eq!(stamped.time, "2026-11-02T04:14:00Z");
    assert_eq!(stamped.identity, Identity::Trusted);
    assert_eq!(stamped.validity, Validity::Valid);
    assert!(stamped.is_over);
    // Without it only the clock of the signer is known, and that was too late.
    let over = &check_file("signed-over").signatures[0];
    assert_eq!(over.stamping, Stamping::None);
    assert_eq!(over.validity, Validity::NotValid);
    assert_eq!(over.identity, Identity::Unknown);
    // Nobody here knows the service.
    let unknown = &check_with(&file("signed-stamped"), &[]).signatures[0];
    assert_eq!(unknown.stamping, Stamping::Unknown);
}

#[test]
fn a_time_service_can_sign_alone() {
    let found = check_file("signed-clock");
    let clock = &found.signatures[1];
    assert_eq!(clock.kind, Kind::Time);
    assert_eq!(clock.integrity, Integrity::Intact);
    assert_eq!(clock.stamping, Stamping::Trusted);
    assert_eq!(clock.identity, Identity::Trusted);
    assert_eq!(clock.time, "2026-11-02T04:14:00Z");
}

#[test]
fn a_certificate_of_a_website_cannot_sign_documents() {
    let one = &check_file("signed-website").signatures[0];
    assert_eq!(one.integrity, Integrity::Intact);
    assert_eq!(one.identity, Identity::OtherPurpose);
}

#[test]
fn what_the_author_does_not_allow_is_found() {
    let one = &check_file("certified-commented").signatures[0];
    assert_eq!(one.kind, Kind::Certification);
    assert_eq!(one.allowed, Some(Allowed::Forms));
    assert!(one.is_against);
}

#[test]
fn every_cut_of_a_file_is_read_without_a_crash() {
    let bytes = file("signed-stamped");
    let start = find(&bytes, b"/Contents <") + 11;
    for step in 0..60 {
        let mut broken = bytes.clone();
        broken[start + step * 37] = b"0f7"[step % 3];
        let found = check_bytes(&broken);
        assert_eq!(found.signatures.len(), 1);
    }
}

#[test]
fn a_file_with_a_password_is_checked_too() {
    let found = check_locked(&file("signed-protected"), &[], Some("open sesame"));
    let one = &found.signatures[0];
    assert_eq!(one.integrity, Integrity::Intact);
    assert_eq!(
        (one.reason.as_str(), one.signer.as_str()),
        ("I agree", "Abdul Karim")
    );
    assert_eq!(found.revisions[0].pages, Some(2));
    let changed = one.changed.as_ref().unwrap();
    assert_eq!((changed.added, changed.other), (1, false), "{changed:?}");
    assert_eq!(changed.places[0].author, "F. Akter");
}

#[test]
fn a_file_without_signatures_has_none() {
    let path = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../tests/fixtures");
    let mut files = fs::read_dir(path).unwrap().flatten();
    let plain = files
        .find(|entry| entry.path().extension().is_some_and(|end| end == "pdf"))
        .unwrap();
    let found = check_bytes(&fs::read(plain.path()).unwrap());
    assert!(found.signatures.is_empty() && found.revisions.is_empty());
}

/// The tests of the interface use these answers. After a wanted change write them again with
/// `PH_WRITE_ANSWERS=1 cargo test --lib signatures`.
#[test]
fn the_interface_is_tested_with_real_answers() {
    let names = [
        "signed",
        "signed-commented",
        "signed-twice",
        "signed-changed",
        "signed-stamped",
        "certified-commented",
    ];
    let answers: BTreeMap<_, _> = names.map(|name| (name, check_file(name))).into();
    let answers = serde_json::to_value(answers).unwrap();
    let path = folder().join("answers.json");
    if std::env::var_os("PH_WRITE_ANSWERS").is_some() {
        let text = serde_json::to_string_pretty(&answers).unwrap();
        fs::write(&path, text + "\n").unwrap();
    }
    let known: serde_json::Value = serde_json::from_slice(&fs::read(&path).unwrap()).unwrap();
    assert_eq!(answers, known);
}
