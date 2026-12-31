//! The documents that are open. The interface never names a file: it gets a number for each document
//! the person chose and can read only those.

mod kept;
mod new_files;

use std::collections::HashMap;
use std::fs::{self, File};
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::SystemTime;

use serde::Serialize;
use tempfile::{NamedTempFile, TempPath};

use crate::errors::AppError;
use crate::helper::properties::Font;
use crate::helper::signatures::Signatures;
use crate::helper::{Changes, Helper, Picture, Reading};

pub use kept::Snapshot;
pub use new_files::{NewFile, Shrunk, Source, SourcePages};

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
    /// The file at `path` when this app read or wrote it last.
    stamp: Stamp,
    /// A copy of the file as it was opened. Every change starts from it, so that another program
    /// that changes the file meanwhile cannot mix with them.
    original: Option<Arc<TempPath>>,
    /// Pictures that the person added, until the document is closed.
    pictures: Vec<StoredPicture>,
    /// Keeps the file of a preview until it is closed.
    _preview: Option<TempPath>,
    /// Whether it only gives pages to others. The same file can be open as a document too.
    is_source: bool,
    /// Where the person wants the parts of the document when it is split.
    parts_folder: Option<PathBuf>,
    /// Where the person wanted a copy that could not be saved.
    failed_copy: Option<PathBuf>,
}

/// A picture in files for temporary data, which are deleted with it.
#[derive(Debug)]
struct StoredPicture {
    picture: Picture,
    _files: Vec<TempPath>,
}

#[derive(Debug, Default)]
struct List {
    last_id: u32,
    entries: HashMap<u32, Entry>,
}

/// Size and time of a file, to notice that another program changed it.
pub type Stamp = (u64, Option<SystemTime>);

impl List {
    fn entry(&self, id: u32) -> Result<&Entry, AppError> {
        self.entries.get(&id).ok_or_else(not_open)
    }

    fn entry_mut(&mut self, id: u32) -> Result<&mut Entry, AppError> {
        self.entries.get_mut(&id).ok_or_else(not_open)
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
            file: Arc::new(Mutex::new(file)),
            stamp: stamp_of(about),
            original: None,
            pictures: Vec::new(),
            _preview: preview,
            is_source: false,
            parts_folder: None,
            failed_copy: None,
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
        self.open_all(paths, false)
    }

    /// Opens files that only give pages to others. Each gets a number of its own, also when it is
    /// open already, so that closing one does not take it away from the other.
    pub fn open_sources(&self, paths: &[PathBuf]) -> Opened {
        self.open_all(paths, true)
    }

    fn open_all(&self, paths: &[PathBuf], is_source: bool) -> Opened {
        let mut opened = Opened::default();
        for path in paths {
            match self.open_one(path, is_source) {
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

    fn open_one(&self, path: &Path, is_source: bool) -> Result<Document, AppError> {
        let path = fs::canonicalize(path)?;
        // Before opening: Windows refuses to open a folder with a misleading reason.
        if !fs::metadata(&path)?.is_file() {
            return Err(AppError::FileUnreadable("not a file".into()));
        }
        let known = |list: &List| {
            let mut entries = list.entries.values();
            let entry = entries.find(|entry| entry.path == path && !entry.is_source);
            entry.map(|entry| entry.document.clone())
        };
        let file = File::open(&path)?;
        let about = file.metadata()?;
        let mut list = self.list();
        if let Some(document) = known(&list).filter(|_| !is_source) {
            return Ok(document);
        }
        let name = name_of(&path);
        let document = list.add(name, path, file, &about, None);
        list.entry_mut(document.id)?.is_source = is_source;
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
            let entry = list.entry(id)?;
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

    /// Checks the digital signatures of a document as it was opened.
    ///
    /// # Errors
    ///
    /// As [`Helper::read`], and like [`Documents::read`] when the file cannot be copied.
    pub fn signatures(
        &self,
        helper: &Helper,
        id: u32,
        password: Option<String>,
    ) -> Result<Signatures, AppError> {
        helper.signatures(&self.original(id)?, password)
    }

    /// Lists the fonts of a document as it was opened.
    ///
    /// # Errors
    ///
    /// As [`Helper::read`], and like [`Documents::read`] when the file cannot be copied.
    pub fn fonts(
        &self,
        helper: &Helper,
        id: u32,
        password: Option<String>,
    ) -> Result<Vec<Font>, AppError> {
        helper.fonts(&self.original(id)?, password)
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
        changes: Changes,
    ) -> Result<Document, AppError> {
        let original = self.original(id)?;
        let (changes, _files) = self.complete(id, changes)?;
        let (_, name) = self.file_of(id)?;
        let preview = NamedTempFile::new()?.into_temp_path();
        helper.write(&original, password, changes, &preview)?;
        let file = File::open(&preview)?;
        let about = file.metadata()?;
        let path = preview.to_path_buf();
        Ok(self.list().add(name, path, file, &about, Some(preview)))
    }

    /// Saves a changed version of a document. From then on the document is the file at `target`, but
    /// what is read of it stays as it was opened, so that all changes can still be undone.
    ///
    /// The new version is written beside its final place and checked. Only then it goes there in one
    /// step, so what was there before is never half replaced.
    ///
    /// # Errors
    ///
    /// As [`Helper::write`], and `FILE_CHANGED` when `target` is the file of the document and
    /// another program changed it, or `FILE_NOT_SAVED` when it is that of another open document.
    /// `DISK_FULL` comes in place of it when there is less space than the document had. Whatever
    /// happens, the old file is still there.
    pub fn save(
        &self,
        helper: &Helper,
        id: u32,
        password: Option<String>,
        changes: Changes,
        target: &Path,
    ) -> Result<Document, AppError> {
        let result = self.write_to(helper, id, password, changes, target);
        let failed_copy = result.is_err().then(|| target.to_owned());
        let mut list = self.list();
        // It can have been closed meanwhile.
        let Ok(entry) = list.entry_mut(id) else {
            return result;
        };
        entry.failed_copy = failed_copy;
        let needed = entry.document.size;
        drop(list);
        result.map_err(|error| match error {
            AppError::FileNotSaved(_) => find_full(target, needed).unwrap_or(error),
            other => other,
        })
    }

    /// Gives the place where the last saving failed, to try it again.
    pub fn failed_target(&self, id: u32) -> Option<PathBuf> {
        self.list().entry(id).ok()?.failed_copy.clone()
    }

    fn write_to(
        &self,
        helper: &Helper,
        id: u32,
        password: Option<String>,
        changes: Changes,
        target: &Path,
    ) -> Result<Document, AppError> {
        let not_saved = |error: std::io::Error| AppError::FileNotSaved(error.kind().to_string());
        let original = self.original(id)?;
        let (changes, _files) = self.complete(id, changes)?;
        let (path, _) = self.file_of(id)?;
        let is_same = fs::canonicalize(target).is_ok_and(|target| target == path);
        // Through a link the file behind it is replaced, not the link.
        let target = if is_same { &path } else { target };
        if !is_same && self.is_open(target) {
            let detail = "another document is open there";
            return Err(AppError::FileNotSaved(detail.into()));
        }
        let before = fs::metadata(target).ok().map(|about| about.permissions());
        if before.as_ref().is_some_and(fs::Permissions::readonly) {
            return Err(AppError::FileNotSaved("the file is read-only".into()));
        }
        let folder = target.parent().unwrap_or(Path::new("."));
        let new = new_file(folder).map_err(not_saved)?.into_temp_path();
        helper.write(&original, password, changes, &new)?;
        let new = lasting(new).map_err(not_saved)?;
        if let Some(before) = before {
            fs::set_permissions(&new, before).map_err(not_saved)?;
        }
        File::options()
            .write(true)
            .open(&new)
            .and_then(|file| file.sync_all())
            .map_err(not_saved)?;
        let about = fs::metadata(&new).map_err(not_saved)?;
        if is_same {
            self.check_unchanged(id)?;
        }
        if let Err(error) = fs::rename(&new, target) {
            if !is_same {
                return Err(not_saved(error));
            }
            // Windows replaces an open file only on some disks. The copy holds the same.
            let file = Arc::clone(&self.list().entry(id)?.file);
            *file.lock().unwrap_or_else(PoisonError::into_inner) = File::open(&*original)?;
            fs::rename(&new, target).map_err(not_saved)?;
        }
        // It has another name now, so there is nothing left to delete.
        let _ = new.keep();
        let path = fs::canonicalize(target)?;
        let mut list = self.list();
        let entry = list.entry_mut(id)?;
        entry.document.name = name_of(&path);
        entry.path = path;
        entry.stamp = stamp_of(&about);
        Ok(entry.document.clone())
    }

    /// Keeps a picture for new objects on the pages of a document. `picture` says what it is; its
    /// files are made here from `data` and `alpha`.
    ///
    /// # Errors
    ///
    /// `INTERNAL` when the document is not open or the disk is full.
    pub fn add_picture(
        &self,
        id: u32,
        mut picture: Picture,
        data: &[u8],
        alpha: Option<&[u8]>,
    ) -> Result<(), AppError> {
        let mut files = Vec::new();
        let mut store = |content: &[u8]| {
            let write = || {
                let mut file = NamedTempFile::new()?;
                file.write_all(content)?;
                Ok(file.into_temp_path())
            };
            let path: TempPath =
                write().map_err(|error: std::io::Error| AppError::Internal(error.to_string()))?;
            let place = path.to_path_buf();
            files.push(path);
            Ok::<_, AppError>(place)
        };
        picture.data = store(data)?;
        picture.alpha = alpha.map(&mut store).transpose()?;
        self.list().entry_mut(id)?.pictures.push(StoredPicture {
            picture,
            _files: files,
        });
        Ok(())
    }

    /// Adds where the pictures of the objects and the files of other pages are, which the interface
    /// does not know. The files are there as long as the second part of the answer.
    fn complete(
        &self,
        id: u32,
        mut changes: Changes,
    ) -> Result<(Changes, Vec<Arc<TempPath>>), AppError> {
        let mut files = Vec::new();
        for input in &mut changes.files {
            let file = self.original(input.document)?;
            input.path = file.to_path_buf();
            files.push(file);
        }
        let list = self.list();
        let pictures = list.entry(id)?.pictures.iter();
        changes.pictures = pictures
            .map(|stored| stored.picture.clone())
            .filter(|picture| {
                let mut objects = changes.objects.iter();
                let mut parts = changes.stamps.iter().flat_map(|stamp| &stamp.parts);
                objects.any(|object| object.image.as_ref() == Some(&picture.id))
                    || parts.any(|part| part.image.as_ref() == Some(&picture.id))
            })
            .collect();
        Ok((changes, files))
    }

    /// Fails when another program changed the file after this one read or wrote it.
    fn check_unchanged(&self, id: u32) -> Result<(), AppError> {
        let list = self.list();
        let entry = list.entry(id)?;
        match fs::metadata(&entry.path) {
            Ok(now) if stamp_of(&now) == entry.stamp => Ok(()),
            // It was deleted, so saving puts it back.
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
            _ => Err(AppError::FileChanged),
        }
    }

    /// Closes everything and deletes the temporary copies. For the end of the app.
    pub fn close_all(&self) {
        self.list().entries.clear();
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
            let mut file = file.lock().unwrap_or_else(PoisonError::into_inner);
            file.seek(SeekFrom::Start(0))?;
            std::io::copy(&mut *file, &mut copy)?;
        }
        let mut list = self.list();
        let entry = list.entry_mut(id)?;
        // Another command may have been faster.
        let original = entry
            .original
            .get_or_insert_with(|| Arc::new(copy.into_temp_path()));
        Ok(Arc::clone(original))
    }

    /// Finds the number of an open document by the path that [`Self::file_of`] gave.
    pub fn id_of(&self, path: &Path) -> Option<u32> {
        let list = self.list();
        let mut entries = list.entries.values();
        let entry = entries.find(|entry| entry.path == path && !entry.is_source);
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

/// Finds out if a file could not be written because the disk is full.
fn find_full(target: &Path, needed: u64) -> Option<AppError> {
    let free = fs4::available_space(target.parent()?).ok()?;
    (free < needed).then_some(AppError::DiskFull { free, needed })
}

fn not_open() -> AppError {
    AppError::Internal("the document is not open".into())
}

fn stamp_of(about: &fs::Metadata) -> Stamp {
    (about.len(), about.modified().ok())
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

/// Takes the mark of a temporary file away, which Windows would keep under the new name. Programs for
/// backups leave such files out. The file is still deleted when it does not get its name.
fn lasting(file: TempPath) -> std::io::Result<TempPath> {
    let path = file.keep().map_err(|error| error.error)?;
    TempPath::try_from_path(path)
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
    fn says_when_the_disk_is_full() {
        let folder = tempfile::tempdir().unwrap();
        let target = folder.path().join("new.pdf");
        let full = find_full(&target, u64::MAX).unwrap();
        assert!(matches!(
            full,
            AppError::DiskFull {
                needed: u64::MAX,
                ..
            }
        ));
        assert!(find_full(&target, 0).is_none());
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
