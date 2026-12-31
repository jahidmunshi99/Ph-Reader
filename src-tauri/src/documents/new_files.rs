//! Makes new files from pages of open documents: combining, extracting and splitting. The documents
//! stay as they are.

use std::fs::{self, File};
use std::path::{Path, PathBuf};
use std::sync::Arc;

use serde::Deserialize;
use tempfile::{NamedTempFile, TempPath};

use super::{Documents, lasting, name_of, new_file};
use crate::errors::AppError;
use crate::helper::creating::NewPage;
use crate::helper::marks::Mark;
use crate::helper::marks::Rect;
use crate::helper::properties::Description;
use crate::helper::protection::{Protection, Wanted};
use crate::helper::recognized::PageText;
use crate::helper::redaction::{Redaction, Removed, Words};
use crate::helper::{Changes, Helper, Input, Output, Part, Take};

/// The longest name of a new file, without its ending. File systems allow a little more.
const LONGEST_NAME: usize = 120;

/// An open document with its changes.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Source {
    /// Its number.
    pub id: u32,
    /// Its password, when it has one.
    pub password: Option<String>,
    /// What is different in it.
    pub changes: Changes,
}

/// Pages of a document for a new file.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SourcePages {
    /// The document.
    pub source: Source,
    /// Its pages after the changes, from 1.
    pub pages: Vec<u32>,
    /// Words of a bookmark that leads to them.
    pub title: Option<String>,
}

/// A part of a document that gets a file of its own.
#[derive(Debug, Clone, Deserialize)]
pub struct NewFile {
    /// The name that the person wants, without a folder. It can become another one, when a file has
    /// that name already or the system does not allow it.
    pub name: String,
    /// Its pages, from 1.
    pub pages: Vec<u32>,
}

/// What came of [`Documents::shrink`].
#[derive(Debug)]
pub struct Shrunk {
    /// The smaller document; nothing when it did not become smaller.
    pub file: Option<TempPath>,
    /// Bytes of the document as it was opened.
    pub before: u64,
    /// Bytes of the new one.
    pub after: u64,
}

impl Documents {
    /// Writes a new file with pages of several documents. It has no password.
    ///
    /// # Errors
    ///
    /// As [`Helper::write`], and `FILE_NOT_SAVED` when `target` is the file of an open document.
    /// What was at `target` before is still there then.
    pub fn collect(
        &self,
        helper: &Helper,
        sources: Vec<SourcePages>,
        keeps_bookmarks: bool,
        target: &Path,
    ) -> Result<(), AppError> {
        self.check_closed(target)?;
        let mut parts = Vec::new();
        let mut takes = Vec::new();
        let mut files = Vec::new();
        for (
            part,
            SourcePages {
                source,
                pages,
                title,
            },
        ) in sources.into_iter().enumerate()
        {
            parts.push(self.part(source, &mut files)?);
            takes.push(Take { part, pages, title });
        }
        let new = beside(target.parent())?;
        let output = Output {
            target: new.to_path_buf(),
            takes,
        };
        helper.collect(parts, vec![output], keeps_bookmarks)?;
        put(new, target)
    }

    /// Finds out how a document is protected. Gives nothing when the password does not fit.
    ///
    /// # Errors
    ///
    /// As [`Helper::read`].
    pub fn inspect(
        &self,
        helper: &Helper,
        id: u32,
        password: Option<String>,
    ) -> Result<Option<Protection>, AppError> {
        helper.inspect(&self.original(id)?, password)
    }

    /// Writes a document with its changes as a new file that is protected in another way.
    ///
    /// # Errors
    ///
    /// As [`Helper::protect`], and `FILE_NOT_SAVED` when `target` is the file of an open document.
    /// What was at `target` before is still there then.
    pub fn protect(
        &self,
        helper: &Helper,
        source: Source,
        protection: Wanted,
        target: &Path,
    ) -> Result<(), AppError> {
        self.check_closed(target)?;
        let mut files = Vec::new();
        let part = self.part(source, &mut files)?;
        let new = beside(target.parent())?;
        helper.protect(part, protection, &new)?;
        put(new, target)
    }

    /// Makes a document with its changes but without some parts of its pages, as a temporary file.
    /// When it gives pages instead, these have to be given as pictures first.
    ///
    /// # Errors
    ///
    /// As [`Helper::redact`].
    pub fn redact(
        &self,
        helper: &Helper,
        source: Source,
        redaction: Redaction,
    ) -> Result<Result<(TempPath, Removed), Vec<u32>>, AppError> {
        let id = source.id;
        let mut files = Vec::new();
        let mut part = self.part(source, &mut files)?;
        let pictures: Vec<_> = {
            let list = self.list();
            let pictures = list.entry(id)?.pictures.iter();
            pictures
                .map(|stored| stored.picture.clone())
                .filter(|picture| redaction.flat.iter().any(|flat| flat.image == picture.id))
                .collect()
        };
        part.changes.pictures.extend(pictures);
        let new = NamedTempFile::new()?.into_temp_path();
        let done = helper.redact(part, redaction, &new)?;
        Ok(done.map(|removed| (new, removed)))
    }

    /// Writes a document with its changes and with recognized text as a new file. A protected document
    /// stays protected.
    ///
    /// # Errors
    ///
    /// As [`Helper::recognize`], and `FILE_NOT_SAVED` when `target` is the file of an open document.
    /// What was at `target` before is still there then.
    pub fn recognize(
        &self,
        helper: &Helper,
        source: Source,
        texts: Vec<PageText>,
        target: &Path,
    ) -> Result<(), AppError> {
        self.check_closed(target)?;
        let mut files = Vec::new();
        let part = self.part(source, &mut files)?;
        let new = beside(target.parent())?;
        helper.recognize(part, texts, &new)?;
        put(new, target)
    }

    /// Writes a document with its changes as a new file that says something else about itself. A
    /// protected document stays protected.
    ///
    /// # Errors
    ///
    /// As [`Helper::describe`], and `FILE_NOT_SAVED` when `target` is the file of an open document.
    /// What was at `target` before is still there then.
    pub fn describe(
        &self,
        helper: &Helper,
        source: Source,
        description: Description,
        target: &Path,
    ) -> Result<(), AppError> {
        self.check_closed(target)?;
        let mut files = Vec::new();
        let part = self.part(source, &mut files)?;
        let new = beside(target.parent())?;
        helper.describe(part, description, &new)?;
        put(new, target)
    }

    /// Makes a document with its changes that takes less space, as a temporary file. Gives also the
    /// size that it has without that, and nothing when it would not become smaller.
    ///
    /// # Errors
    ///
    /// As [`Helper::shrink`].
    pub fn shrink(&self, helper: &Helper, source: Source) -> Result<Shrunk, AppError> {
        let mut files = Vec::new();
        let part = self.part(source, &mut files)?;
        let before = fs::metadata(&part.input.path)?.len();
        let new = NamedTempFile::new()?.into_temp_path();
        helper.shrink(part, &new)?;
        let after = fs::metadata(&new)?.len();
        Ok(Shrunk {
            file: (after < before).then_some(new),
            before,
            after,
        })
    }

    /// Writes a new document with pictures that belong to open files, or with words.
    ///
    /// # Errors
    ///
    /// As [`Helper::create`], and `FILE_NOT_SAVED` when `target` is the file of an open document.
    /// What was at `target` before is still there then.
    pub fn create(
        &self,
        helper: &Helper,
        pages: Vec<NewPage>,
        objects: Vec<Mark>,
        target: &Path,
    ) -> Result<(), AppError> {
        self.check_closed(target)?;
        let pictures = {
            let list = self.list();
            let stored = list.entries.values().flat_map(|entry| &entry.pictures);
            stored
                .map(|stored| stored.picture.clone())
                .filter(|picture| {
                    let mut objects = objects.iter();
                    objects.any(|object| object.image.as_ref() == Some(&picture.id))
                })
                .collect()
        };
        let new = beside(target.parent())?;
        helper.create(pages, objects, pictures, &new)?;
        put(new, target)
    }

    /// Writes a picture into [`Documents::parts_folder`]. No file is replaced. Gives the new file.
    ///
    /// # Errors
    ///
    /// `INTERNAL` when the document is not open or `content` is not a picture, `FILE_NOT_SAVED` when
    /// it cannot be written.
    pub fn save_picture(&self, id: u32, name: &str, content: &[u8]) -> Result<PathBuf, AppError> {
        let ending = match content {
            [0x89, b'P', b'N', b'G', ..] => "png",
            [0xff, 0xd8, 0xff, ..] => "jpg",
            _ => return Err(AppError::Internal("this is not a picture".into())),
        };
        let folder = self.parts_folder(id, None)?;
        let new = beside(Some(&folder))?;
        fs::write(&new, content).map_err(not_saved)?;
        store(&new)?;
        place(new, &folder, &safe_name(name), ending)
    }

    /// Puts a copy of a temporary file at `target`.
    ///
    /// # Errors
    ///
    /// `FILE_NOT_SAVED` when that is not possible or a document is open there. What was there before
    /// is still there then.
    pub fn keep(&self, file: &Path, target: &Path) -> Result<(), AppError> {
        self.check_closed(target)?;
        let new = beside(target.parent())?;
        fs::copy(file, &new).map_err(not_saved)?;
        put(new, target)
    }

    fn check_closed(&self, target: &Path) -> Result<(), AppError> {
        if self.is_open(target) {
            let detail = "a document is open there";
            return Err(AppError::FileNotSaved(detail.into()));
        }
        Ok(())
    }

    /// Finds how many pages each part of a document can have, so that no part is larger than
    /// `limit` bytes.
    ///
    /// # Errors
    ///
    /// As [`Helper::divide`].
    pub fn divide(
        &self,
        helper: &Helper,
        source: Source,
        limit: u64,
    ) -> Result<Vec<u32>, AppError> {
        let mut files = Vec::new();
        helper.divide(self.part(source, &mut files)?, limit)
    }

    /// Gives the folder for the parts of a document, or chooses another one.
    ///
    /// # Errors
    ///
    /// `INTERNAL` when the document is not open.
    pub fn parts_folder(&self, id: u32, choice: Option<PathBuf>) -> Result<PathBuf, AppError> {
        let mut list = self.list();
        let entry = list.entry_mut(id)?;
        if choice.is_some() {
            entry.parts_folder = choice;
        }
        let own = entry.path.parent().map(Path::to_path_buf);
        Ok(entry.parts_folder.clone().or(own).unwrap_or_default())
    }

    /// Finds out if words of a page can be replaced. Of the changes only the pages that were added
    /// count.
    ///
    /// # Errors
    ///
    /// As [`Helper::find_words`], and like [`Documents::read`] when the file cannot be copied.
    pub fn find_words(
        &self,
        helper: &Helper,
        source: Source,
        page: u32,
        area: Rect,
    ) -> Result<Words, AppError> {
        let mut files = Vec::new();
        let part = self.part(source, &mut files)?;
        helper.find_words(part, page, area)
    }

    /// Writes the parts of a document into [`Documents::parts_folder`]. No file is replaced. Gives
    /// the names of the new files.
    ///
    /// # Errors
    ///
    /// As [`Helper::write`]. There is no new file then.
    pub fn split(
        &self,
        helper: &Helper,
        source: Source,
        parts: Vec<NewFile>,
    ) -> Result<Vec<String>, AppError> {
        let folder = self.parts_folder(source.id, None)?;
        let mut files = Vec::new();
        let document = self.part(source, &mut files)?;
        let mut new = Vec::new();
        let mut outputs = Vec::new();
        for NewFile { name, pages } in parts {
            let file = beside(Some(&folder))?;
            outputs.push(Output {
                target: file.to_path_buf(),
                takes: vec![Take {
                    part: 0,
                    pages,
                    title: None,
                }],
            });
            new.push((file, name));
        }
        helper.collect(vec![document], outputs, true)?;
        let mut done: Vec<PathBuf> = Vec::new();
        for (file, name) in new {
            let placed = store(&file).and_then(|()| place(file, &folder, &safe_name(&name), "pdf"));
            match placed {
                Ok(path) => done.push(path),
                Err(error) => {
                    // All of them or none.
                    for path in done {
                        let _ = fs::remove_file(path);
                    }
                    return Err(error);
                }
            }
        }
        Ok(done.iter().map(|path| name_of(path)).collect())
    }

    /// Finds everything that the helper needs to know about a document. The files are there as long
    /// as what is added to `files`.
    fn part(&self, source: Source, files: &mut Vec<Arc<TempPath>>) -> Result<Part, AppError> {
        let original = self.original(source.id)?;
        let path = original.to_path_buf();
        let (changes, more) = self.complete(source.id, source.changes)?;
        files.push(original);
        files.extend(more);
        Ok(Part {
            input: Input {
                document: source.id,
                path,
                password: source.password,
            },
            changes,
        })
    }
}

fn not_saved(error: std::io::Error) -> AppError {
    AppError::FileNotSaved(error.kind().to_string())
}

/// Makes an empty file in the folder where it will get its name.
fn beside(folder: Option<&Path>) -> Result<TempPath, AppError> {
    let folder = folder.unwrap_or(Path::new("."));
    Ok(new_file(folder).map_err(not_saved)?.into_temp_path())
}

/// Gives a new file its name. What was there before is replaced in one step.
fn put(new: TempPath, target: &Path) -> Result<(), AppError> {
    store(&new)?;
    let new = lasting(new).map_err(not_saved)?;
    fs::rename(&new, target).map_err(not_saved)?;
    // It has another name now, so there is nothing left to delete.
    let _ = new.keep();
    Ok(())
}

/// Waits until a file is on the disk.
fn store(path: &Path) -> Result<(), AppError> {
    let file = File::options().write(true).open(path);
    file.and_then(|file| file.sync_all()).map_err(not_saved)
}

/// Gives a file its name, or the next free one such as "Report (2).pdf".
fn place(mut file: TempPath, folder: &Path, name: &str, ending: &str) -> Result<PathBuf, AppError> {
    let mut count = 1;
    loop {
        let path = folder.join(if count == 1 {
            format!("{name}.{ending}")
        } else {
            format!("{name} ({count}).{ending}")
        });
        match file.persist_noclobber(&path) {
            Ok(()) => return Ok(path),
            Err(error) if error.error.kind() == std::io::ErrorKind::AlreadyExists => {
                file = error.path;
                count += 1;
            }
            Err(error) => return Err(not_saved(error.error)),
        }
    }
}

/// Makes a name, without its ending, that Windows and macOS allow and that cannot lead to another
/// folder.
fn safe_name(name: &str) -> String {
    const RESERVED: [&str; 4] = ["CON", "PRN", "AUX", "NUL"];
    let name = name.trim();
    let end = name.len().saturating_sub(4);
    let has_ending = name
        .get(end..)
        .is_some_and(|ending| ending.eq_ignore_ascii_case(".pdf"));
    let name = if has_ending { &name[..end] } else { name };
    let name: String = name
        .chars()
        .map(|sign| match sign {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '_',
            sign if sign.is_control() => '_',
            sign => sign,
        })
        .collect();
    let mut short = String::new();
    for sign in name.trim_start_matches(['.', ' ']).chars() {
        if short.len() + sign.len_utf8() > LONGEST_NAME {
            break;
        }
        short.push(sign);
    }
    let short = short.trim_end_matches(['.', ' ']);
    let first = short.split('.').next().unwrap_or_default();
    let first = first.trim_end().to_ascii_uppercase();
    let is_port = |name: &str| {
        let digit = name.strip_prefix("COM").or(name.strip_prefix("LPT"));
        digit.is_some_and(|digit| digit.len() == 1 && digit.as_bytes()[0].is_ascii_digit())
    };
    if short.is_empty() {
        "Part".into()
    } else if RESERVED.contains(&first.as_str()) || is_port(&first) {
        format!("_{short}")
    } else {
        short.into()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_name_cannot_lead_to_another_folder() {
        let names = [
            ("Report part 1", "Report part 1"),
            ("Report.PDF", "Report"),
            ("../../etc/passwd", "_.._etc_passwd"),
            (r"C:\Windows\a", "C__Windows_a"),
            ("রিপোর্ট ১", "রিপোর্ট ১"),
            ("a. . ", "a"),
            ("..", "Part"),
            ("", "Part"),
            ("con", "_con"),
            ("COM1.x", "_COM1.x"),
            ("Common", "Common"),
            ("a\nb", "a_b"),
        ];
        for (name, expected) in names {
            assert_eq!(safe_name(name), expected, "{name}");
        }
        assert!(safe_name(&"ক".repeat(200)).len() <= LONGEST_NAME);
    }
}
