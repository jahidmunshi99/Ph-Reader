//! The documents that are open. The interface never names a file: it gets a number for each document
//! the person chose and can read only those.

use std::collections::HashMap;
use std::fs::{self, File};
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::SystemTime;

use serde::Serialize;
use tempfile::{NamedTempFile, TempPath};

use crate::errors::AppError;
use crate::helper::marks::Operation;
use crate::helper::{Helper, Reading};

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
    /// Stays open, so that the document can be read to the end even when its file is replaced. Empty
    /// after Windows had to let go of it to put a new file in its place.
    file: Arc<Mutex<Option<File>>>,
    /// When the file was changed last before it was opened.
    modified: Option<SystemTime>,
    /// A copy of the file as it was opened. Every change starts from it, so that another program
    /// that changes the file meanwhile cannot mix with them.
    original: Option<Arc<TempPath>>,
    /// Keeps the file of a preview until it is closed.
    _preview: Option<TempPath>,
}

#[derive(Debug, Default)]
struct List {
    last_id: u32,
    entries: HashMap<u32, Entry>,
}

impl List {
    fn entry(&self, id: u32) -> Result<&Entry, AppError> {
        let entry = self.entries.get(&id);
        entry.ok_or_else(|| AppError::Internal("the document is not open".into()))
    }

    fn add(
        &mut self,
        name: String,
        path: PathBuf,
        file: File,
        about: &fs::Metadata,
        preview: Option<TempPath>,
    ) -> Document {
        self.last_id += 1;
        let document = Document {
            id: self.last_id,
            name,
            size: about.len(),
        };
        let entry = Entry {
            document: document.clone(),
            path,
            file: Arc::new(Mutex::new(Some(file))),
            modified: about.modified().ok(),
            original: None,
            _preview: preview,
        };
        self.entries.insert(document.id, entry);
        document
    }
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
        let known = |list: &List| {
            let entry = list.entries.values().find(|entry| entry.path == path);
            entry.map(|entry| entry.document.clone())
        };
        let file = File::open(&path)?;
        let about = file.metadata()?;
        let mut list = self.list();
        if let Some(document) = known(&list) {
            return Ok(document);
        }
        let name = name_of(&path);
        Ok(list.add(name, path, file, &about, None))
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
            let entry = list.entry(id)?;
            (Arc::clone(&entry.file), entry.document.size)
        };
        if begin > end || end > size || end - begin > LONGEST_READ {
            return Err(AppError::Internal("wrong range".into()));
        }
        let length =
            usize::try_from(end - begin).map_err(|error| AppError::Internal(error.to_string()))?;
        let mut bytes = vec![0; length];
        let mut slot = file.lock().unwrap_or_else(PoisonError::into_inner);
        let file = slot
            .as_mut()
            .ok_or_else(|| AppError::FileUnreadable("a new version replaced it".into()))?;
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
        let entry = list.entry(id)?;
        Ok((entry.path.clone(), entry.document.name.clone()))
    }

    /// Lists the marks and comments of a document.
    ///
    /// # Errors
    ///
    /// As [`Helper::read`], and like [`Documents::read`] when the file cannot be copied.
    pub fn read_marks(
        &self,
        helper: &Helper,
        id: u32,
        password: Option<String>,
    ) -> Result<Reading, AppError> {
        helper.read(&self.original(id)?, password)
    }

    /// Opens a changed version of a document that is only for looking at. Its file is in the folder
    /// for temporary files and is deleted when it is closed. A protected document stays protected.
    ///
    /// # Errors
    ///
    /// As [`Helper::write`].
    pub fn preview(
        &self,
        helper: &Helper,
        id: u32,
        password: Option<String>,
        operations: Vec<Operation>,
    ) -> Result<Document, AppError> {
        let original = self.original(id)?;
        let (_, name) = self.file_of(id)?;
        let preview = NamedTempFile::new()?.into_temp_path();
        helper.write(&original, password, operations, &preview)?;
        let file = File::open(&preview)?;
        let about = file.metadata()?;
        let path = preview.to_path_buf();
        Ok(self.list().add(name, path, file, &about, Some(preview)))
    }

    /// Saves a changed version of a document and opens it. The old number stays open until it is
    /// closed.
    ///
    /// The new version is written beside its final place and checked. Only then it goes there in one
    /// step, so what was there before is never half replaced.
    ///
    /// # Errors
    ///
    /// As [`Helper::write`], and `FILE_CHANGED` when `target` is the file of the document and
    /// another program changed it, or `FILE_NOT_SAVED` when it is that of another open document.
    /// Whatever happens, the old file is still there.
    pub fn save(
        &self,
        helper: &Helper,
        id: u32,
        password: Option<String>,
        operations: Vec<Operation>,
        target: &Path,
    ) -> Result<Document, AppError> {
        let original = self.original(id)?;
        let (path, _) = self.file_of(id)?;
        let is_same = fs::canonicalize(target).is_ok_and(|target| target == path);
        // Through a link the file behind it is replaced, not the link.
        let target = if is_same { &path } else { target };
        if !is_same && self.is_open(target) {
            return Err(AppError::FileNotSaved(
                "another document is open there".into(),
            ));
        }
        let folder = target.parent().unwrap_or(Path::new("."));
        let new = new_file(folder)
            .map_err(|error| AppError::FileNotSaved(error.kind().to_string()))?
            .into_temp_path();
        helper.write(&original, password, operations, &new)?;
        if let Ok(before) = fs::metadata(target) {
            fs::set_permissions(&new, before.permissions())
                .map_err(|error| AppError::FileNotSaved(error.kind().to_string()))?;
        }
        File::options()
            .write(true)
            .open(&new)
            .and_then(|file| file.sync_all())
            .map_err(|error| AppError::FileNotSaved(error.kind().to_string()))?;
        if is_same {
            self.check_unchanged(id)?;
        }
        self.put_in_place(&new, target, is_same.then_some(id))?;
        // It has another name now, so there is nothing left to delete.
        let _ = new.keep();
        let path = fs::canonicalize(target)?;
        let file = File::open(&path)?;
        let about = file.metadata()?;
        Ok(self.list().add(name_of(&path), path, file, &about, None))
    }

    /// Renames a new file to its place.
    fn put_in_place(&self, new: &Path, target: &Path, id: Option<u32>) -> Result<(), AppError> {
        let not_saved = |error: std::io::Error| AppError::FileNotSaved(error.kind().to_string());
        let Err(error) = fs::rename(new, target) else {
            return Ok(());
        };
        let Some(id) = id else {
            return Err(not_saved(error));
        };
        // Windows replaces an open file only on some disks, so this lets go of it for a moment.
        let slot = Arc::clone(&self.list().entry(id)?.file);
        let mut slot = slot.lock().unwrap_or_else(PoisonError::into_inner);
        slot.take();
        fs::rename(new, target).map_err(|error| {
            *slot = File::open(target).ok();
            not_saved(error)
        })
    }

    /// Fails when another program changed the file after it was opened.
    fn check_unchanged(&self, id: u32) -> Result<(), AppError> {
        let list = self.list();
        let entry = list.entry(id)?;
        match fs::metadata(&entry.path) {
            Ok(now)
                if now.len() == entry.document.size && now.modified().ok() == entry.modified =>
            {
                Ok(())
            }
            // It was deleted, so saving puts it back.
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
            _ => Err(AppError::FileChanged),
        }
    }

    /// Gives the copy of a file as it was opened, and makes it the first time.
    fn original(&self, id: u32) -> Result<Arc<TempPath>, AppError> {
        let file = {
            let list = self.list();
            let entry = list.entry(id)?;
            if let Some(original) = &entry.original {
                return Ok(Arc::clone(original));
            }
            Arc::clone(&entry.file)
        };
        let mut copy = NamedTempFile::new()?;
        {
            let mut slot = file.lock().unwrap_or_else(PoisonError::into_inner);
            let file = slot
                .as_mut()
                .ok_or_else(|| AppError::FileUnreadable("a new version replaced it".into()))?;
            file.seek(SeekFrom::Start(0))?;
            std::io::copy(file, &mut copy)?;
        }
        let mut list = self.list();
        let entry = list
            .entries
            .get_mut(&id)
            .ok_or_else(|| AppError::Internal("the document is not open".into()))?;
        // Another command may have been faster.
        let original = entry
            .original
            .get_or_insert_with(|| Arc::new(copy.into_temp_path()));
        Ok(Arc::clone(original))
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

/// Makes an empty file with the rights that a new file normally has. Temporary files can be read only
/// by their owner.
fn new_file(folder: &Path) -> std::io::Result<NamedTempFile> {
    let mut builder = tempfile::Builder::new();
    builder.prefix(".ph-reader-");
    #[cfg(unix)]
    let rights = std::os::unix::fs::PermissionsExt::from_mode(0o666);
    #[cfg(unix)]
    builder.permissions(rights);
    builder.tempfile_in(folder)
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
