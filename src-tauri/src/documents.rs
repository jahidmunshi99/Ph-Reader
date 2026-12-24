//! The documents that are open. The interface never names a file: it gets a number for each document
//! the person chose and can read only those.

use std::collections::HashMap;
use std::fs::{self, File};
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};

use serde::Serialize;

use crate::errors::AppError;

/// The most bytes that one call of [`Documents::read`] returns.
pub const LONGEST_READ: u64 = 32 * 1024 * 1024;

/// What the interface knows about an open document.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Document {
    /// Number for the other commands, never used twice while the app runs.
    pub id: u32,
    /// Name of the file without its folder.
    pub name: String,
    /// Size in bytes.
    pub size: u64,
}

/// A file that could not be opened.
#[derive(Debug, Clone, Serialize)]
pub struct Failure {
    /// Name of the file without its folder.
    pub name: String,
    /// Why, as in [`AppError::code`].
    pub code: &'static str,
}

/// The answer for some files that the person chose together.
#[derive(Debug, Clone, Default, Serialize)]
pub struct Opened {
    /// The ones that are open now, also when they were open before.
    pub documents: Vec<Document>,
    /// The others.
    pub failures: Vec<Failure>,
}

#[derive(Debug)]
struct Entry {
    document: Document,
    path: PathBuf,
    /// Stays open, so that the document can be read to the end even when its file is replaced.
    file: Arc<Mutex<File>>,
}

#[derive(Debug, Default)]
struct List {
    last_id: u32,
    entries: HashMap<u32, Entry>,
}

/// Every open document.
#[derive(Debug, Default)]
pub struct Documents(Mutex<List>);

impl Documents {
    /// Opens files for reading. A file that is already open keeps its number.
    pub fn open(&self, paths: &[PathBuf]) -> Opened {
        let mut opened = Opened::default();
        for path in paths {
            match self.open_one(path) {
                Ok(document) => opened.documents.push(document),
                Err(error) => {
                    log::warn!("A document was not opened: {error}");
                    opened.failures.push(Failure {
                        name: name_of(path),
                        code: error.code(),
                    });
                }
            }
        }
        opened
    }

    fn open_one(&self, path: &Path) -> Result<Document, AppError> {
        let path = fs::canonicalize(path)?;
        // Before opening: Windows refuses to open a folder with a misleading reason.
        if !fs::metadata(&path)?.is_file() {
            return Err(AppError::FileUnreadable("not a file".into()));
        }
        let file = File::open(&path)?;
        let size = file.metadata()?.len();
        let mut list = self.list();
        if let Some(entry) = list.entries.values().find(|entry| entry.path == path) {
            return Ok(entry.document.clone());
        }
        list.last_id += 1;
        let document = Document {
            id: list.last_id,
            name: name_of(&path),
            size,
        };
        let entry = Entry {
            document: document.clone(),
            path,
            file: Arc::new(Mutex::new(file)),
        };
        list.entries.insert(document.id, entry);
        Ok(document)
    }

    /// Reads the bytes from `begin` up to `end`, without `end`.
    ///
    /// # Errors
    ///
    /// `INTERNAL` when the document is not open or the range is wrong, `FILE_UNREADABLE` when the
    /// file became shorter or its disk is gone.
    pub fn read(&self, id: u32, begin: u64, end: u64) -> Result<Vec<u8>, AppError> {
        let (file, size) = {
            let list = self.list();
            let entry = list
                .entries
                .get(&id)
                .ok_or_else(|| AppError::Internal("the document is not open".into()))?;
            (Arc::clone(&entry.file), entry.document.size)
        };
        if begin > end || end > size || end - begin > LONGEST_READ {
            return Err(AppError::Internal("wrong range".into()));
        }
        let length =
            usize::try_from(end - begin).map_err(|error| AppError::Internal(error.to_string()))?;
        let mut bytes = vec![0; length];
        let mut file = file.lock().unwrap_or_else(PoisonError::into_inner);
        file.seek(SeekFrom::Start(begin))?;
        file.read_exact(&mut bytes)?;
        Ok(bytes)
    }

    /// Gives the path and the name of a document.
    ///
    /// # Errors
    ///
    /// `INTERNAL` when it is not open.
    pub fn file_of(&self, id: u32) -> Result<(PathBuf, String), AppError> {
        let list = self.list();
        let entry = list.entries.get(&id);
        entry
            .map(|entry| (entry.path.clone(), entry.document.name.clone()))
            .ok_or_else(|| AppError::Internal("the document is not open".into()))
    }

    /// Finds the number of an open document by the path that [`Self::file_of`] gave.
    pub fn id_of(&self, path: &Path) -> Option<u32> {
        let list = self.list();
        let entry = list.entries.values().find(|entry| entry.path == path);
        entry.map(|entry| entry.document.id)
    }

    /// Tells if a path is the file of an open document, so that it is not overwritten.
    pub fn is_open(&self, path: &Path) -> bool {
        fs::canonicalize(path)
            .is_ok_and(|path| self.list().entries.values().any(|entry| entry.path == path))
    }

    /// Lets go of a document. Closing one that is not open does nothing.
    pub fn close(&self, id: u32) {
        self.list().entries.remove(&id);
    }

    fn list(&self) -> MutexGuard<'_, List> {
        // Every change is one call on the map, so a panic cannot leave a half-done one.
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

fn name_of(path: &Path) -> String {
    path.file_name()
        .unwrap_or(path.as_os_str())
        .to_string_lossy()
        .into_owned()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn file(folder: &Path, name: &str, text: &str) -> PathBuf {
        let path = folder.join(name);
        fs::write(&path, text).unwrap();
        path
    }

    #[test]
    fn reads_only_what_was_opened() {
        let folder = tempfile::tempdir().unwrap();
        let documents = Documents::default();
        let opened = documents.open(&[file(folder.path(), "রিপোর্ট a.pdf", "0123456789")]);
        let document = &opened.documents[0];
        assert_eq!(document.name, "রিপোর্ট a.pdf");
        assert_eq!(document.size, 10);
        assert_eq!(documents.read(document.id, 2, 5).unwrap(), b"234");
        assert_eq!(documents.read(document.id, 0, 10).unwrap(), b"0123456789");
        assert_eq!(documents.read(document.id, 10, 10).unwrap(), b"");
        for (id, begin, end) in [(document.id, 5, 11), (document.id, 5, 4), (99, 0, 1)] {
            assert_eq!(
                documents.read(id, begin, end).unwrap_err().code(),
                "INTERNAL"
            );
        }
        documents.close(document.id);
        documents.close(document.id);
        documents.read(document.id, 0, 1).unwrap_err();
    }

    #[test]
    fn the_same_file_is_opened_once() {
        let folder = tempfile::tempdir().unwrap();
        let path = file(folder.path(), "a.pdf", "a");
        let roundabout = folder.path().join(".").join("a.pdf");
        let documents = Documents::default();
        let opened = documents.open(&[path.clone(), roundabout]);
        assert_eq!(opened.documents[0], opened.documents[1]);
        assert!(documents.is_open(&path));
        let (stored, _) = documents.file_of(opened.documents[0].id).unwrap();
        assert_eq!(documents.id_of(&stored), Some(opened.documents[0].id));
        assert_eq!(documents.id_of(folder.path()), None);
        assert!(!documents.is_open(folder.path()));
        documents.close(opened.documents[0].id);
        assert_ne!(
            documents.open(&[path]).documents[0].id,
            opened.documents[0].id
        );
    }

    #[test]
    fn one_bad_file_does_not_stop_the_others() {
        let folder = tempfile::tempdir().unwrap();
        let opened = Documents::default().open(&[
            folder.path().join("gone.pdf"),
            folder.path().to_owned(),
            file(folder.path(), "a.pdf", "a"),
        ]);
        assert_eq!(opened.documents.len(), 1);
        let codes: Vec<_> = opened.failures.iter().map(|failure| failure.code).collect();
        assert_eq!(codes, ["FILE_NOT_FOUND", "FILE_UNREADABLE"]);
        assert_eq!(opened.failures[0].name, "gone.pdf");
    }

    #[test]
    fn says_when_the_file_became_shorter() {
        let folder = tempfile::tempdir().unwrap();
        let path = file(folder.path(), "a.pdf", "0123456789");
        let documents = Documents::default();
        let id = documents.open(std::slice::from_ref(&path)).documents[0].id;
        fs::write(&path, "0").unwrap();
        assert_eq!(
            documents.read(id, 0, 10).unwrap_err().code(),
            "FILE_UNREADABLE"
        );
    }
}
