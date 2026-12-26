//! Keeps the unsaved work of open documents on the disk and gives it back after a crash.

use std::path::PathBuf;

use tauri::ipc::Response;
use tauri::{AppHandle, Manager, Runtime, State};

use crate::documents::Documents;
use crate::errors::AppError;
use crate::recovery::{Offer, Recovery, Restored};

/// The folder is local to this computer; Windows can copy the other one to a server.
pub(super) fn folder<R: Runtime>(app: &AppHandle<R>) -> Result<PathBuf, AppError> {
    let data = app.path().app_local_data_dir();
    let data = data.map_err(|error| AppError::Internal(error.to_string()))?;
    Ok(data.join("unsaved-work"))
}

/// Writes down the work on a document. `files` are the open files that its added pages come from.
///
/// # Errors
///
/// As [`Recovery::keep`] and [`Documents::snapshot`].
#[tauri::command(async)]
pub fn keep_work<R: Runtime>(
    app: AppHandle<R>,
    documents: State<'_, Documents>,
    recovery: State<'_, Recovery>,
    id: u32,
    files: Vec<u32>,
    edits: String,
    summary: String,
) -> Result<(), AppError> {
    let snapshot = documents.snapshot(id, &files)?;
    recovery.keep(&folder(&app)?, id, snapshot, edits, summary)
}

/// Removes the kept work of a document, because it was saved or given up.
///
/// # Errors
///
/// As [`Recovery::forget`].
#[tauri::command(async)]
pub fn forget_work<R: Runtime>(
    app: AppHandle<R>,
    recovery: State<'_, Recovery>,
    id: u32,
) -> Result<(), AppError> {
    recovery.forget(&folder(&app)?, id)
}

/// Lists the work that can be restored. The interface calls this when it starts. When it was drawn
/// again after a problem, its documents of before are closed here.
///
/// # Errors
///
/// As [`Recovery::list`].
#[tauri::command(async)]
pub fn list_work<R: Runtime>(
    app: AppHandle<R>,
    documents: State<'_, Documents>,
    recovery: State<'_, Recovery>,
) -> Result<Vec<Offer>, AppError> {
    documents.close_all();
    recovery.list(&folder(&app)?)
}

/// Opens a document with its kept work.
///
/// # Errors
///
/// As [`Recovery::restore`].
#[tauri::command(async)]
pub fn restore_work<R: Runtime>(
    app: AppHandle<R>,
    documents: State<'_, Documents>,
    recovery: State<'_, Recovery>,
    number: u32,
) -> Result<Restored, AppError> {
    recovery
        .restore(&folder(&app)?, &documents, number)
        .inspect_err(|error| log::error!("Kept work was not restored: {error}"))
}

/// Removes work that the person does not want.
///
/// # Errors
///
/// As [`Recovery::discard`].
#[tauri::command(async)]
pub fn discard_work<R: Runtime>(
    app: AppHandle<R>,
    recovery: State<'_, Recovery>,
    numbers: Vec<u32>,
) -> Result<(), AppError> {
    recovery.discard(&folder(&app)?, &numbers)
}

/// Gives a picture that was added to a document, as raw bytes: its data and then its alpha channel.
///
/// # Errors
///
/// As [`Documents::read_picture`].
#[tauri::command(async)]
pub fn read_picture(
    documents: State<'_, Documents>,
    document: u32,
    picture: String,
) -> Result<Response, AppError> {
    documents
        .read_picture(document, &picture)
        .map(Response::new)
}
