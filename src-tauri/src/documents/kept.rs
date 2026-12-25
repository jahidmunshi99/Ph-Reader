//! Gives everything that is needed to have an open document again after a crash, and opens it from
//! that.

use std::fs::{self, File};
use std::path::{Path, PathBuf};
use std::sync::Arc;

use tempfile::{NamedTempFile, TempPath};

use super::{Document, Documents, Stamp, StoredPicture};
use crate::errors::AppError;
use crate::helper::Picture;

/// An open document with the files that its changes need. The files are there as long as this.
#[derive(Debug)]
pub struct Snapshot {
    /// Where the document is saved.
    pub path: PathBuf,
    /// Its name.
    pub name: String,
    /// The file at `path` when this app read or wrote it last.
    pub stamp: Stamp,
    /// The document as it was opened.
    pub original: Arc<TempPath>,
    /// Names of the other files that pages come from, and those files as they were opened.
    pub sources: Vec<(String, Arc<TempPath>)>,
    /// The pictures that were added, the first one first. Their files can be gone when the document
    /// is closed meanwhile.
    pub pictures: Vec<Picture>,
}

impl Documents {
    /// Describes an open document. `sources` are the other files that pages come from.
    ///
    /// # Errors
    ///
    /// `INTERNAL` when one of them is not open, and like [`Documents::read`] when a file cannot be
    /// copied.
    pub fn snapshot(&self, id: u32, sources: &[u32]) -> Result<Snapshot, AppError> {
        let original = self.original(id)?;
        let sources = sources
            .iter()
            .map(|&source| Ok((self.file_of(source)?.1, self.original(source)?)))
            .collect::<Result<_, AppError>>()?;
        let list = self.list();
        let entry = list.entry(id)?;
        let pictures = entry.pictures.iter();
        Ok(Snapshot {
            path: entry.path.clone(),
            name: entry.document.name.clone(),
            stamp: entry.stamp,
            original,
            sources,
            pictures: pictures.map(|stored| stored.picture.clone()).collect(),
        })
    }

    /// Opens a document from a kept copy of what it was, whatever is at `path` now. Saving it there
    /// fails like for any document when another program changed the file since `stamp`.
    ///
    /// # Errors
    ///
    /// As for opening a file.
    pub fn open_kept(
        &self,
        path: PathBuf,
        name: String,
        stamp: Stamp,
        copy: &Path,
        pictures: Vec<Picture>,
    ) -> Result<Document, AppError> {
        let pictures = pictures
            .into_iter()
            .map(|mut picture| {
                let data = share(&picture.data)?;
                picture.data = data.to_path_buf();
                let alpha = picture.alpha.as_deref().map(share).transpose()?;
                picture.alpha = alpha.as_ref().map(|file| file.to_path_buf());
                let files = [data].into_iter().chain(alpha).collect();
                Ok(StoredPicture {
                    picture,
                    _files: files,
                })
            })
            .collect::<std::io::Result<Vec<_>>>()?;
        self.add_kept(path, name, copy, |entry| {
            entry.stamp = stamp;
            entry.pictures = pictures;
        })
    }

    /// Opens a file that only gives pages from a kept copy.
    ///
    /// # Errors
    ///
    /// As for opening a file.
    pub fn open_kept_source(&self, name: String, copy: &Path) -> Result<Document, AppError> {
        // Its own place is not needed, because nothing is ever saved there.
        self.add_kept(copy.to_owned(), name, copy, |entry| entry.is_source = true)
    }

    fn add_kept(
        &self,
        path: PathBuf,
        name: String,
        copy: &Path,
        change: impl FnOnce(&mut super::Entry),
    ) -> Result<Document, AppError> {
        let original = share(copy)?;
        let file = File::open(&original)?;
        let about = file.metadata()?;
        let mut list = self.list();
        let document = list.add(name, path, file, &about, None);
        let entry = list.entry_mut(document.id)?;
        entry.original = Some(Arc::new(original));
        change(entry);
        Ok(document)
    }

    /// Gives the bytes of a picture of a document: its data and then its alpha channel.
    ///
    /// # Errors
    ///
    /// `INTERNAL` when there is no such picture, `FILE_UNREADABLE` when it cannot be read.
    pub fn read_picture(&self, id: u32, picture: &str) -> Result<Vec<u8>, AppError> {
        let list = self.list();
        let mut pictures = list.entry(id)?.pictures.iter();
        let stored = pictures.find(|stored| stored.picture.id == picture);
        let Some(Picture { data, alpha, .. }) = stored.map(|stored| &stored.picture) else {
            return Err(AppError::Internal("no such picture".into()));
        };
        let mut bytes = fs::read(data)?;
        if let Some(alpha) = alpha {
            bytes.extend(fs::read(alpha)?);
        }
        Ok(bytes)
    }
}

/// Makes a temporary file with the same content. It takes no space of its own on the same disk. That
/// is safe because neither of the two is ever written again.
fn share(from: &Path) -> std::io::Result<TempPath> {
    if let Ok(link) = tempfile::Builder::new().make(|path| fs::hard_link(from, path)) {
        return Ok(link.into_temp_path());
    }
    let mut copy = NamedTempFile::new()?;
    std::io::copy(&mut File::open(from)?, &mut copy)?;
    Ok(copy.into_temp_path())
}
