//! Opens documents that the person chose in the file dialog, dropped on the window or gave when the
//! app was started, and reads and closes them.

use std::path::PathBuf;

use tauri::ipc::Response;
use tauri::{AppHandle, DragDropEvent, Emitter, Manager, Runtime, State, Window, WindowEvent};
use tauri_plugin_dialog::{DialogExt, FilePath};

use crate::documents::{Documents, Opened};
use crate::errors::AppError;

/// Event with an [`Opened`] after files were dropped on the window.
pub const DROPPED_EVENT: &str = "documents-dropped";

/// Shows the file dialog and opens what the person chooses. Nothing is opened when they cancel.
///
/// # Errors
///
/// Never fails as a whole; files that cannot be opened are in [`Opened::failures`].
#[tauri::command(async)]
pub fn pick_documents<R: Runtime>(
    app: AppHandle<R>,
    window: Window<R>,
    documents: State<'_, Documents>,
) -> Result<Opened, AppError> {
    Ok(documents.open(&choose(&app, &window, PDF, true)))
}

/// A kind of files for a file dialog: its name and the endings of its files.
pub(super) type FileKind = (&'static str, &'static [&'static str]);

/// PDF files.
pub(super) const PDF: FileKind = ("PDF", &["pdf"]);

/// Shows the file dialog for a kind of files and waits for the answer.
pub(super) fn choose<R: Runtime>(
    app: &AppHandle<R>,
    window: &Window<R>,
    (kind, endings): FileKind,
    is_several: bool,
) -> Vec<PathBuf> {
    let dialog = app.dialog().file().add_filter(kind, endings);
    // The dialog belongs to the window, except on Linux, where only tests run.
    #[cfg(any(windows, target_os = "macos"))]
    let dialog = dialog.set_parent(window);
    #[cfg(not(any(windows, target_os = "macos")))]
    let _ = window;
    let files = if is_several {
        dialog.blocking_pick_files().unwrap_or_default()
    } else {
        dialog.blocking_pick_file().into_iter().collect()
    };
    let paths = files.into_iter().filter_map(|file| match file {
        FilePath::Path(path) => Some(path),
        FilePath::Url(url) => url.to_file_path().ok(),
    });
    paths.collect()
}

/// Opens the files that were given when the app was started, as Windows does for "Open with".
///
/// # Errors
///
/// Never fails as a whole, like [`pick_documents`].
#[tauri::command(async)]
pub fn start_documents(documents: State<'_, Documents>) -> Result<Opened, AppError> {
    Ok(documents.open(&files_in(std::env::args_os().skip(1))))
}

/// Leaves out options such as `--flag`, which are not files.
fn files_in(arguments: impl Iterator<Item = std::ffi::OsString>) -> Vec<PathBuf> {
    arguments
        .filter(|argument| !argument.to_string_lossy().starts_with('-'))
        .map(PathBuf::from)
        .collect()
}

/// Reads a part of an open document as raw bytes.
///
/// # Errors
///
/// As [`Documents::read`].
#[tauri::command(async)]
pub fn read_document(
    documents: State<'_, Documents>,
    id: u32,
    begin: u64,
    end: u64,
) -> Result<Response, AppError> {
    documents
        .read(id, begin, end)
        .map(Response::new)
        .inspect_err(|error| log::error!("A document cannot be read: {error}"))
}

/// Lets go of the file of a document.
///
/// # Errors
///
/// Never fails today; it returns a `Result` so that every command has the same shape.
#[tauri::command]
pub fn close_document(documents: State<'_, Documents>, id: u32) -> Result<(), AppError> {
    documents.close(id);
    Ok(())
}

/// Opens files that were dropped on the window and tells the interface.
pub fn open_dropped<R: Runtime>(window: &Window<R>, event: &WindowEvent) {
    let WindowEvent::DragDrop(DragDropEvent::Drop { paths, .. }) = event else {
        return;
    };
    let window = window.clone();
    let paths = paths.clone();
    // A slow disk must not stop the window.
    tauri::async_runtime::spawn_blocking(move || {
        let opened = window.state::<Documents>().open(&paths);
        if let Err(error) = window.emit(DROPPED_EVENT, opened) {
            log::error!("The interface was not told about dropped files: {error}");
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn takes_files_and_no_options_from_the_start() {
        let given = ["--flag", "a.pdf", "-x", "b c.pdf"].map(Into::into);
        assert_eq!(
            files_in(given.into_iter()),
            [PathBuf::from("a.pdf"), PathBuf::from("b c.pdf")]
        );
    }
}
