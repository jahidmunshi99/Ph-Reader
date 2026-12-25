//! Keeps unsaved work, lets the app end without a word, and opens the work again.

// A failed step is a failed test.
#![allow(clippy::unwrap_used)]

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::Duration;

use ph_reader_lib::documents::Documents;
use ph_reader_lib::helper::{Changes, Helper, Picture};
use ph_reader_lib::recovery::{Recovery, Restored};
use tempfile::TempDir;

const HELPER: &str = env!("CARGO_BIN_EXE_ph-reader-helper");
const FORM: &str = "../tests/fixtures/form.pdf";

/// One test at a time. While one starts the helper, the new process shares the open files of all others
/// for a moment, and with them the locks that a crash should have taken away.
static ALONE: Mutex<()> = Mutex::new(());

/// The files of a person, and one running copy of the app. Dropping only `documents` and `recovery` is
/// what a crash does.
struct Desk {
    folder: TempDir,
    documents: Documents,
    recovery: Recovery,
    alone: MutexGuard<'static, ()>,
}

impl Desk {
    fn new() -> Self {
        let alone = ALONE.lock().unwrap_or_else(PoisonError::into_inner);
        let folder = tempfile::tempdir().unwrap();
        fs::copy(FORM, folder.path().join("a.pdf")).unwrap();
        fs::copy(FORM, folder.path().join("b.pdf")).unwrap();
        Self {
            folder,
            documents: Documents::default(),
            recovery: Recovery::default(),
            alone,
        }
    }

    fn path(&self, name: &str) -> PathBuf {
        self.folder.path().join(name)
    }

    fn kept(&self) -> PathBuf {
        self.path("kept")
    }

    fn open(&self, name: &str) -> u32 {
        self.documents.open(&[self.path(name)]).documents[0].id
    }

    fn keep(&self, id: u32, files: &[u32], edits: &str) {
        let snapshot = self.documents.snapshot(id, files).unwrap();
        self.recovery
            .keep(&self.kept(), id, snapshot, edits.into(), "{}".into())
            .unwrap();
    }

    fn names(&self) -> Vec<String> {
        let offers = self.recovery.list(&self.kept()).unwrap();
        offers.into_iter().map(|offer| offer.name).collect()
    }

    fn crash(self) -> Self {
        Self {
            folder: self.folder,
            documents: Documents::default(),
            recovery: Recovery::default(),
            alone: self.alone,
        }
    }

    fn restore_first(&self) -> Restored {
        let offers = self.recovery.list(&self.kept()).unwrap();
        self.recovery
            .restore(&self.kept(), &self.documents, offers[0].number)
            .unwrap()
    }

    fn save(&self, id: u32, target: &Path) -> Result<(), &'static str> {
        let helper = Helper::at(HELPER, Duration::from_secs(60));
        self.documents
            .save(&helper, id, None, Changes::default(), target)
            .map(|_| ())
            .map_err(|error| error.code())
    }
}

/// Everything below a folder that is no lock.
fn files_in(folder: &Path) -> Vec<PathBuf> {
    let mut found = Vec::new();
    for entry in fs::read_dir(folder).unwrap() {
        let path = entry.unwrap().path();
        if path.is_dir() {
            found.extend(files_in(&path));
        } else if !path.ends_with("lock") {
            found.push(path);
        }
    }
    found
}

#[test]
fn work_is_there_after_a_crash_until_it_is_forgotten() {
    let desk = Desk::new();
    let (a, b) = (desk.open("a.pdf"), desk.open("b.pdf"));
    desk.keep(a, &[], "first");
    desk.keep(b, &[], "other");
    desk.keep(a, &[], "second");
    let desk = desk.crash();
    assert_eq!(desk.names(), ["a.pdf", "b.pdf"]);

    let restored = desk.restore_first();
    assert_eq!(restored.edits, "second");
    assert_eq!(restored.other, None);
    let id = restored.document.id;
    let bytes = fs::read(FORM).unwrap();
    let read = desk.documents.read(id, 0, restored.document.size).unwrap();
    assert_eq!(read, bytes);
    // Another crash right away costs nothing.
    let desk = desk.crash();
    assert_eq!(desk.names(), ["a.pdf", "b.pdf"]);

    let id = desk.restore_first().document.id;
    desk.keep(id, &[], "third");
    desk.save(id, &desk.path("a.pdf")).unwrap();
    desk.recovery.forget(&desk.kept(), id).unwrap();
    desk.recovery.forget(&desk.kept(), id).unwrap();
    let desk = desk.crash();
    let offers = desk.recovery.list(&desk.kept()).unwrap();
    assert_eq!(offers.len(), 1);
    assert_eq!(offers[0].name, "b.pdf");
    desk.recovery
        .discard(&desk.kept(), &[offers[0].number])
        .unwrap();
    assert!(desk.names().is_empty());
    assert_eq!(files_in(&desk.kept()), Vec::<PathBuf>::new());
}

#[test]
fn pages_of_other_files_and_pictures_come_back() {
    let desk = Desk::new();
    let id = desk.open("a.pdf");
    let source = desk.documents.open_sources(&[desk.path("b.pdf")]).documents[0].id;
    let picture = |id: &str| Picture {
        id: id.into(),
        width: 2,
        height: 1,
        is_jpeg: false,
        is_gray: false,
        data: "".into(),
        alpha: None,
    };
    let add = |name: &str, data: &[u8], alpha| {
        let added = desk.documents.add_picture(id, picture(name), data, alpha);
        added.unwrap();
    };
    add("full", b"abc", None);
    desk.keep(id, &[source], "one");
    add("clear", b"defg", Some(b"hi"));
    desk.keep(id, &[source], "two");
    // What was added stays as it was, whatever happens to its file.
    fs::remove_file(desk.path("b.pdf")).unwrap();

    let desk = desk.crash();
    let restored = desk.restore_first();
    let about = serde_json::to_value(&restored.pictures).unwrap();
    assert_eq!(about[0]["id"], "full");
    assert_eq!(about[1]["alpha"], 2);
    let id = restored.document.id;
    assert_eq!(desk.documents.read_picture(id, "full").unwrap(), b"abc");
    assert_eq!(desk.documents.read_picture(id, "clear").unwrap(), b"defghi");
    desk.documents.read_picture(id, "none").unwrap_err();
    let source = &restored.sources[0];
    assert_eq!(source.name, "b.pdf");
    let bytes = desk.documents.read(source.id, 0, source.size).unwrap();
    assert_eq!(bytes, fs::read(FORM).unwrap());
    // It can be kept again from what was kept.
    desk.keep(id, &[source.id], "three");
    let desk = desk.crash();
    let restored = desk.restore_first();
    assert_eq!(
        (restored.edits.as_str(), restored.pictures.len()),
        ("three", 2)
    );
}

#[test]
fn a_file_that_changed_since_is_not_replaced() {
    let desk = Desk::new();
    let id = desk.open("a.pdf");
    desk.keep(id, &[], "");
    fs::write(desk.path("a.pdf"), "of another program").unwrap();
    let desk = desk.crash();
    let other = desk.open("a.pdf");
    let restored = desk.restore_first();
    assert_eq!(restored.other, Some(other));
    desk.documents.close(other);
    let id = restored.document.id;
    let path = desk.path("a.pdf");
    assert_eq!(desk.save(id, &path), Err("FILE_CHANGED"));
    assert_eq!(fs::read(&path).unwrap(), b"of another program");
    // Windows has more than one way to write the same path.
    let failed = desk.documents.failed_target(id).unwrap();
    assert_eq!(failed.canonicalize().unwrap(), path.canonicalize().unwrap());
    desk.save(id, &desk.path("copy.pdf")).unwrap();
    assert_eq!(desk.documents.failed_target(id), None);
}

#[test]
fn a_deleted_file_comes_back_when_it_is_saved() {
    let desk = Desk::new();
    let id = desk.open("a.pdf");
    desk.keep(id, &[], "");
    fs::remove_file(desk.path("a.pdf")).unwrap();
    let desk = desk.crash();
    let id = desk.restore_first().document.id;
    desk.save(id, &desk.path("a.pdf")).unwrap();
    assert!(desk.path("a.pdf").exists());
}

#[test]
fn the_work_of_a_running_copy_is_left_alone() {
    let desk = Desk::new();
    desk.keep(desk.open("a.pdf"), &[], "");
    let second = Recovery::default();
    assert_eq!(second.list(&desk.kept()).unwrap(), []);
    assert_eq!(files_in(&desk.kept()).len(), 2);
    // The interface of the first copy was drawn again.
    assert_eq!(desk.names(), ["a.pdf"]);
}

#[test]
fn damaged_work_costs_nothing_else() {
    let desk = Desk::new();
    let (a, b) = (desk.open("a.pdf"), desk.open("b.pdf"));
    desk.keep(a, &[], "");
    desk.keep(b, &[], "");
    let is_of_a =
        |path: &PathBuf| fs::read_to_string(path).is_ok_and(|text| text.contains("a.pdf"));
    let work = files_in(&desk.kept()).into_iter().find(is_of_a).unwrap();
    fs::write(&work, "{").unwrap();
    // This one ended before its work was complete.
    fs::create_dir(work.parent().unwrap().with_file_name("77")).unwrap();
    let desk = desk.crash();
    assert_eq!(desk.names(), ["b.pdf"]);
    // It may be from a newer version, so it is not thrown away.
    assert_eq!(files_in(&desk.kept()).len(), 4);

    let id = desk.restore_first().document.id;
    let gone = files_in(&desk.kept());
    for file in gone.iter().filter(|path| path.ends_with("original")) {
        fs::remove_file(file).unwrap();
    }
    let number = desk.recovery.list(&desk.kept()).unwrap()[0].number;
    desk.documents.close(id);
    let failed = desk
        .recovery
        .restore(&desk.kept(), &desk.documents, number)
        .unwrap_err();
    assert_eq!(failed.code(), "FILE_NOT_FOUND");
}

#[test]
fn another_running_copy_is_noticed() {
    let desk = Desk::new();
    assert!(!desk.recovery.has_company(&desk.kept()).unwrap());
    let other = Recovery::default();
    assert!(other.has_company(&desk.kept()).unwrap());
    assert!(desk.recovery.has_company(&desk.kept()).unwrap());
    drop(other);
    assert!(!desk.recovery.has_company(&desk.kept()).unwrap());
}
