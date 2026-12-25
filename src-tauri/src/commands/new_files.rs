//! Makes new files from open documents: combining, extracting, splitting, protecting and
//! redacting.

use serde::Serialize;
use tauri::{AppHandle, Runtime, State, Window};
use tauri_plugin_dialog::DialogExt;

use super::documents::{PDF, choose};
use super::marks::choose_target;
use crate::documents::{Documents, NewFile, Opened, Source, SourcePages};
use crate::errors::AppError;
use crate::helper::Helper;
use crate::helper::protection::{Protection, Wanted};
use crate::helper::redaction::{Redaction, Removed};

/// The most parts that a document can be split into at once.
const MOST_PARTS: usize = 1_000;

/// Shows the file dialog and opens what the person chooses only to take pages from it. Close each
/// file like a document.
///
/// # Errors
///
/// Never fails as a whole; files that cannot be opened are in [`Opened::failures`].
#[tauri::command(async)]
pub fn pick_sources<R: Runtime>(
    app: AppHandle<R>,
    window: Window<R>,
    documents: State<'_, Documents>,
    is_several: bool,
) -> Result<Opened, AppError> {
    Ok(documents.open_sources(&choose(&app, &window, PDF, is_several)))
}

/// Asks where to save, writes a new file with the pages there and opens it. Gives nothing when the
/// person cancels.
///
/// # Errors
///
/// As [`Documents::collect`].
#[tauri::command(async)]
pub fn collect_pages<R: Runtime>(
    window: Window<R>,
    documents: State<'_, Documents>,
    helper: State<'_, Helper>,
    sources: Vec<SourcePages>,
    keeps_bookmarks: bool,
    name: String,
) -> Result<Opened, AppError> {
    let first = sources.first().map(|pages| pages.source.id);
    let first = first.ok_or_else(|| AppError::Internal("no pages".into()))?;
    let (path, _) = documents.file_of(first)?;
    let Some(target) = choose_target(&window, path.parent(), &name) else {
        return Ok(Opened::default());
    };
    documents
        .collect(&helper, sources, keeps_bookmarks, &target)
        .inspect_err(|error| log::error!("A new file was not made: {error}"))?;
    Ok(documents.open(&[target]))
}

/// Finds how many pages each part of a document can have, so that no part is larger than `limit`
/// bytes.
///
/// # Errors
///
/// As [`Documents::divide`].
#[tauri::command(async)]
pub fn divide_document(
    documents: State<'_, Documents>,
    helper: State<'_, Helper>,
    source: Source,
    limit: u64,
) -> Result<Vec<u32>, AppError> {
    documents
        .divide(&helper, source, limit)
        .inspect_err(|error| log::error!("The parts cannot be found: {error}"))
}

/// Gives the name of the folder for the parts of a document. With `is_choosing` the person can choose
/// another one first.
///
/// # Errors
///
/// `INTERNAL` when the document is not open.
#[tauri::command(async)]
pub fn parts_folder<R: Runtime>(
    window: Window<R>,
    documents: State<'_, Documents>,
    id: u32,
    is_choosing: bool,
) -> Result<String, AppError> {
    let now = documents.parts_folder(id, None)?;
    let choice = is_choosing.then(|| {
        let dialog = window.dialog().file().set_directory(&now);
        // The dialog belongs to the window, except on Linux, where only tests run.
        #[cfg(any(windows, target_os = "macos"))]
        let dialog = dialog.set_parent(&window);
        dialog.blocking_pick_folder()?.into_path().ok()
    });
    let folder = documents.parts_folder(id, choice.flatten())?;
    let name = folder.file_name().unwrap_or(folder.as_os_str());
    Ok(name.to_string_lossy().into_owned())
}

/// Writes the parts of a document as new files and gives their names.
///
/// # Errors
///
/// As [`Documents::split`], and `INTERNAL` for too many parts.
#[tauri::command(async)]
pub fn split_document(
    documents: State<'_, Documents>,
    helper: State<'_, Helper>,
    source: Source,
    parts: Vec<NewFile>,
) -> Result<Vec<String>, AppError> {
    if parts.is_empty() || parts.len() > MOST_PARTS {
        return Err(AppError::Internal("wrong number of parts".into()));
    }
    documents
        .split(&helper, source, parts)
        .inspect_err(|error| log::error!("A document was not split: {error}"))
}

/// Finds out how a document is protected. Gives nothing when the password does not fit. The password is
/// not kept.
///
/// # Errors
///
/// As [`Documents::inspect`].
#[tauri::command(async)]
pub fn inspect_protection(
    documents: State<'_, Documents>,
    helper: State<'_, Helper>,
    id: u32,
    password: Option<String>,
) -> Result<Option<Protection>, AppError> {
    documents
        .inspect(&helper, id, password)
        .inspect_err(|error| log::error!("The protection cannot be read: {error}"))
}

/// Asks where to save, writes the document there with another protection and opens the new file. Gives
/// nothing when the person cancels. The passwords are not kept.
///
/// # Errors
///
/// As [`Documents::protect`].
#[tauri::command(async)]
pub fn protect_document<R: Runtime>(
    window: Window<R>,
    documents: State<'_, Documents>,
    helper: State<'_, Helper>,
    source: Source,
    protection: Wanted,
    name: String,
) -> Result<Opened, AppError> {
    let (path, _) = documents.file_of(source.id)?;
    let Some(target) = choose_target(&window, path.parent(), &name) else {
        return Ok(Opened::default());
    };
    documents
        .protect(&helper, source, protection, &target)
        .inspect_err(|error| log::error!("A protected file was not made: {error}"))?;
    Ok(documents.open(&[target]))
}

/// What came of [`redact_document`].
#[derive(Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Redacted {
    /// The new file; empty when there is none.
    opened: Opened,
    /// What is not in it any more.
    removed: Option<Removed>,
    /// Pages, from 1, that can only be cleaned as pictures. There is no new file then.
    needs_pictures: Vec<u32>,
}

/// Takes parts of pages out of a document, checks the result, asks where to save it and opens the new
/// file. Gives nothing when the person cancels.
///
/// # Errors
///
/// As [`Documents::redact`] and [`Documents::keep`].
#[tauri::command(async)]
pub fn redact_document<R: Runtime>(
    window: Window<R>,
    documents: State<'_, Documents>,
    helper: State<'_, Helper>,
    source: Source,
    redaction: Redaction,
    name: String,
) -> Result<Redacted, AppError> {
    let (path, _) = documents.file_of(source.id)?;
    let done = documents
        .redact(&helper, source, redaction)
        .inspect_err(|error| log::error!("A redacted file was not made: {error}"))?;
    let (file, removed) = match done {
        Ok(done) => done,
        Err(needs_pictures) => {
            return Ok(Redacted {
                needs_pictures,
                ..Redacted::default()
            });
        }
    };
    let Some(target) = choose_target(&window, path.parent(), &name) else {
        return Ok(Redacted::default());
    };
    documents
        .keep(&file, &target)
        .inspect_err(|error| log::error!("A redacted file was not saved: {error}"))?;
    Ok(Redacted {
        opened: documents.open(&[target]),
        removed: Some(removed),
        needs_pictures: Vec::new(),
    })
}
