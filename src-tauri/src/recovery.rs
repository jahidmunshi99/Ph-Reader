//! Keeps unsaved work on the disk, so that it is there after a crash. Nothing here decides about it:
//! work goes only when the interface says that it was saved, given up or discarded.
//!
//! Every running copy of the app has a folder that it holds with a lock. The system lets go of the lock
//! when the app ends in any way, so a folder without one is from a copy that is gone. The next copy
//! takes over what is in it. In the folder each document has one of its own with
//!
//! - `work.json`: a [`Work`], replaced in one step whenever the work changes,
//! - `original`, `source-0` …: the document and the files of added pages as they were opened,
//! - `picture-0`, `alpha-0` …: added pictures.
//!
//! All but `work.json` never change, so they are written once. They are links where the disk allows.

use std::collections::HashMap;
use std::fs::{self, File, TryLockError};
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::sync::{Mutex, PoisonError};

use serde::{Deserialize, Serialize};
use tempfile::NamedTempFile;
use time::OffsetDateTime;
use time::format_description::well_known::Rfc3339;

use crate::documents::{Document, Documents, Snapshot, Stamp};
use crate::errors::AppError;
use crate::helper::Picture;

/// Version of [`Work`]. Work of another version stays where it is and is not offered.
const VERSION: u32 = 1;
const LOCK: &str = "lock";
const WORK: &str = "work.json";
const ORIGINAL: &str = "original";

/// Everything about the unsaved work of a document that is not in a file of its own.
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Work {
    version: u32,
    /// Where the document is saved.
    path: PathBuf,
    name: String,
    /// The file at `path` when this app read or wrote it last.
    stamp: Stamp,
    /// In UTC as ISO 8601.
    kept_at: String,
    /// Names of the files of added pages.
    sources: Vec<String>,
    /// The added pictures. Their paths are those of another time and are not used.
    pictures: Vec<Picture>,
    /// How much was changed, for the interface.
    summary: String,
    /// The changes, for the interface.
    edits: String,
}

/// Work that can be restored.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Offer {
    /// Number for the other functions.
    pub number: u32,
    /// Name of the document.
    pub name: String,
    /// When it was kept, in UTC as ISO 8601.
    pub kept_at: String,
    /// What the interface gave to [`Recovery::keep`].
    pub summary: String,
}

/// A document that is open again.
#[derive(Debug, Serialize)]
pub struct Restored {
    /// The document as it was opened then, without its changes.
    pub document: Document,
    /// The files of added pages.
    pub sources: Vec<Document>,
    /// The added pictures.
    pub pictures: Vec<AddedPicture>,
    /// What the interface gave to [`Recovery::keep`].
    pub edits: String,
    /// Another open document with the same file.
    pub other: Option<u32>,
}

/// What a picture is, without its data.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AddedPicture {
    id: String,
    width: u32,
    height: u32,
    is_jpeg: bool,
    is_gray: bool,
    /// How many bytes at the end of the data are the alpha channel.
    alpha: u64,
}

#[derive(Debug)]
struct Session {
    folder: PathBuf,
    /// Held until the app ends.
    _lock: File,
    last_number: u32,
    /// The folders of open documents.
    current: HashMap<u32, u32>,
}

/// The kept work of this copy of the app.
#[derive(Debug, Default)]
pub struct Recovery(Mutex<Option<Session>>);

impl Recovery {
    /// Writes down the work on an open document, in place of what was kept of it before.
    ///
    /// # Errors
    ///
    /// `FILE_NOT_SAVED` when it cannot be written; what was kept before is still there then.
    pub fn keep(
        &self,
        folder: &Path,
        id: u32,
        snapshot: Snapshot,
        edits: String,
        summary: String,
    ) -> Result<(), AppError> {
        self.with(folder, |session| {
            let number = session.number_of(id)?;
            write(&session.folder_of(number), snapshot, edits, summary).map_err(not_kept)
        })
    }

    /// Removes the kept work of a document, because it was saved or given up.
    ///
    /// # Errors
    ///
    /// `FILE_NOT_SAVED` when it cannot be removed.
    pub fn forget(&self, folder: &Path, id: u32) -> Result<(), AppError> {
        self.with(folder, |session| {
            let Some(&number) = session.current.get(&id) else {
                return Ok(());
            };
            remove(&session.folder_of(number)).map_err(not_kept)?;
            session.current.remove(&id);
            Ok(())
        })
    }

    /// Lists all work that can be restored, the newest first. Call it when the interface has just
    /// started: no document is open then, also when an earlier interface had some.
    ///
    /// # Errors
    ///
    /// `FILE_NOT_SAVED` when the folder cannot be used.
    pub fn list(&self, folder: &Path) -> Result<Vec<Offer>, AppError> {
        self.with(folder, |session| {
            session.current.clear();
            let mut offers = Vec::new();
            for number in numbers_in(&session.folder).map_err(not_kept)? {
                match read(&session.folder_of(number)) {
                    Ok(work) => offers.push(Offer {
                        number,
                        name: work.name,
                        kept_at: work.kept_at,
                        summary: work.summary,
                    }),
                    Err(error) => log::error!("Kept work cannot be read: {error}"),
                }
            }
            offers.sort_by(|a, b| b.kept_at.cmp(&a.kept_at));
            Ok(offers)
        })
    }

    /// Opens a document with its kept work. The work stays kept until [`Recovery::forget`].
    ///
    /// # Errors
    ///
    /// As for opening a file. Nothing is open then, and the work is still there.
    pub fn restore(
        &self,
        folder: &Path,
        documents: &Documents,
        number: u32,
    ) -> Result<Restored, AppError> {
        self.with(folder, |session| {
            let place = session.folder_of(number);
            let work = read(&place)?;
            let mut pictures = work.pictures;
            let mut added = Vec::new();
            for (index, picture) in pictures.iter_mut().enumerate() {
                picture.data = place.join(format!("picture-{index}"));
                let alpha = picture.alpha.is_some();
                picture.alpha = alpha.then(|| place.join(format!("alpha-{index}")));
                let length = |path: &PathBuf| fs::metadata(path).map(|about| about.len());
                added.push(AddedPicture {
                    id: picture.id.clone(),
                    width: picture.width,
                    height: picture.height,
                    is_jpeg: picture.is_jpeg,
                    is_gray: picture.is_gray,
                    alpha: picture.alpha.as_ref().map_or(Ok(0), length)?,
                });
            }
            let mut sources = Vec::new();
            let open = || {
                for (index, name) in work.sources.into_iter().enumerate() {
                    let copy = place.join(format!("source-{index}"));
                    sources.push(documents.open_kept_source(name, &copy)?);
                }
                let other = documents.id_of(&work.path);
                let copy = place.join(ORIGINAL);
                let document =
                    documents.open_kept(work.path, work.name, work.stamp, &copy, pictures)?;
                Ok::<_, AppError>((document, other))
            };
            let (document, other) = open().inspect_err(|_| {
                for source in &sources {
                    documents.close(source.id);
                }
            })?;
            // The interface can try again after it failed there.
            session.current.retain(|_, known| *known != number);
            session.current.insert(document.id, number);
            Ok(Restored {
                document,
                sources,
                pictures: added,
                edits: work.edits,
                other,
            })
        })
    }

    /// Removes work that the person does not want.
    ///
    /// # Errors
    ///
    /// `FILE_NOT_SAVED` when some of it cannot be removed.
    pub fn discard(&self, folder: &Path, numbers: &[u32]) -> Result<(), AppError> {
        self.with(folder, |session| {
            for &number in numbers {
                remove(&session.folder_of(number)).map_err(not_kept)?;
                session.current.retain(|_, known| *known != number);
            }
            Ok(())
        })
    }

    /// Tells if another copy of the app is running, which could have unsaved work.
    ///
    /// # Errors
    ///
    /// `FILE_NOT_SAVED` when the folder cannot be used.
    pub fn has_company(&self, folder: &Path) -> Result<bool, AppError> {
        self.with(folder, |session| {
            for entry in fs::read_dir(folder).map_err(not_kept)? {
                let other = entry.map_err(not_kept)?.path();
                if other == session.folder || !other.is_dir() {
                    continue;
                }
                // A copy that has ended just now took its folder's lock with it.
                let is_held = File::open(other.join(LOCK))
                    .is_ok_and(|lock| matches!(lock.try_lock(), Err(TryLockError::WouldBlock)));
                if is_held {
                    return Ok(true);
                }
            }
            Ok(false)
        })
    }

    /// Runs `work` with the folder of this copy, which is made in `folder` the first time.
    fn with<T>(
        &self,
        folder: &Path,
        work: impl FnOnce(&mut Session) -> Result<T, AppError>,
    ) -> Result<T, AppError> {
        // What is known here is only about folders, and those are looked at again every time.
        let mut slot = self.0.lock().unwrap_or_else(PoisonError::into_inner);
        let session = match slot.take() {
            Some(session) => session,
            None => Session::start(folder).map_err(not_kept)?,
        };
        work(slot.insert(session))
    }
}

impl Session {
    /// Makes the folder of this copy and takes over what copies that are gone left behind.
    fn start(folder: &Path) -> io::Result<Self> {
        private_folder(folder)?;
        // One copy at a time, so that no other finds a new folder before it has its lock.
        let turn = File::create(folder.join(LOCK))?;
        turn.lock()?;
        let own = tempfile::Builder::new()
            .prefix("session-")
            .tempdir_in(folder)?
            .keep();
        let lock = File::create(own.join(LOCK))?;
        lock.lock()?;
        let mut session = Self {
            folder: own,
            _lock: lock,
            last_number: 0,
            current: HashMap::new(),
        };
        for entry in fs::read_dir(folder)? {
            let other = entry?.path();
            if other == session.folder || !other.is_dir() {
                continue;
            }
            if let Err(error) = session.take_over(&other) {
                log::error!("The work of an ended copy cannot be taken over: {error}");
            }
        }
        Ok(session)
    }

    /// Moves the work of another copy here, unless that is still running.
    fn take_over(&mut self, other: &Path) -> io::Result<()> {
        let lock = File::create(other.join(LOCK))?;
        match lock.try_lock() {
            Ok(()) => {}
            Err(TryLockError::WouldBlock) => return Ok(()),
            Err(TryLockError::Error(error)) => return Err(error),
        }
        for number in numbers_in(other)? {
            let from = other.join(number.to_string());
            // It ended before anything was complete.
            if !from.join(WORK).exists() {
                fs::remove_dir_all(from)?;
                continue;
            }
            self.last_number += 1;
            fs::rename(from, self.folder_of(self.last_number))?;
        }
        drop(lock);
        fs::remove_dir_all(other)
    }

    fn folder_of(&self, number: u32) -> PathBuf {
        self.folder.join(number.to_string())
    }

    /// Gives the number of the folder of a document, a new one the first time.
    fn number_of(&mut self, id: u32) -> Result<u32, AppError> {
        if let Some(&number) = self.current.get(&id) {
            return Ok(number);
        }
        self.last_number += 1;
        let number = self.last_number;
        private_folder(&self.folder_of(number)).map_err(not_kept)?;
        self.current.insert(id, number);
        Ok(number)
    }
}

/// Lists the numbers of the folders with work.
fn numbers_in(folder: &Path) -> io::Result<Vec<u32>> {
    let mut numbers = Vec::new();
    for entry in fs::read_dir(folder)? {
        let name = entry?.file_name();
        numbers.extend(name.to_str().and_then(|name| name.parse::<u32>().ok()));
    }
    Ok(numbers)
}

/// Makes a folder that only the person can read, where the system has that for files. On Windows the
/// folder of the app is already private.
fn private_folder(folder: &Path) -> io::Result<()> {
    let mut builder = fs::DirBuilder::new();
    builder.recursive(true);
    #[cfg(unix)]
    std::os::unix::fs::DirBuilderExt::mode(&mut builder, 0o700);
    builder.create(folder)
}

fn write(place: &Path, snapshot: Snapshot, edits: String, summary: String) -> io::Result<()> {
    store(place, ORIGINAL, &snapshot.original)?;
    for (index, (_, file)) in snapshot.sources.iter().enumerate() {
        store(place, &format!("source-{index}"), file)?;
    }
    for (index, Picture { data, alpha, .. }) in snapshot.pictures.iter().enumerate() {
        store(place, &format!("picture-{index}"), data)?;
        if let Some(alpha) = alpha {
            store(place, &format!("alpha-{index}"), alpha)?;
        }
    }
    let now = OffsetDateTime::now_utc().format(&Rfc3339);
    let work = Work {
        version: VERSION,
        path: snapshot.path,
        name: snapshot.name,
        stamp: snapshot.stamp,
        kept_at: now.map_err(io::Error::other)?,
        sources: snapshot.sources.into_iter().map(|(name, _)| name).collect(),
        pictures: snapshot.pictures,
        summary,
        edits,
    };
    let mut file = NamedTempFile::new_in(place)?;
    file.write_all(&serde_json::to_vec(&work)?)?;
    file.as_file().sync_all()?;
    file.persist(place.join(WORK))
        .map_err(|error| error.error)?;
    Ok(())
}

/// Puts a file that never changes into a folder, the first time. It gets its name when it is complete.
fn store(place: &Path, name: &str, from: &Path) -> io::Result<()> {
    let target = place.join(name);
    if target.exists() {
        return Ok(());
    }
    if fs::hard_link(from, &target).is_ok() {
        // It can still be only in the memory of the system. A link that is lost with the power is no
        // reason to give up the rest.
        return File::options().write(true).open(&target)?.sync_all();
    }
    let mut copy = NamedTempFile::new_in(place)?;
    io::copy(&mut File::open(from)?, &mut copy)?;
    copy.as_file().sync_all()?;
    copy.persist(target).map_err(|error| error.error)?;
    Ok(())
}

fn read(place: &Path) -> Result<Work, AppError> {
    let bytes = fs::read(place.join(WORK))?;
    let work: Work = serde_json::from_slice(&bytes)
        .map_err(|error| AppError::FileUnreadable(format!("{:?}", error.classify())))?;
    if work.version != VERSION {
        return Err(AppError::FileUnreadable("another version".into()));
    }
    Ok(work)
}

/// Removes the folder of some work. What says that there is work goes first, so that a half removed one
/// is never offered.
fn remove(place: &Path) -> io::Result<()> {
    for result in [fs::remove_file(place.join(WORK)), fs::remove_dir_all(place)] {
        match result {
            Err(error) if error.kind() != io::ErrorKind::NotFound => return Err(error),
            _ => {}
        }
    }
    Ok(())
}

fn not_kept(error: io::Error) -> AppError {
    AppError::FileNotSaved(error.kind().to_string())
}
