//! Opens documents that the person chose in the file dialog, dropped on the window, gave when the
//! app was started or opened in the file manager while it runs, and reads and closes them.

use std::path::PathBuf;
use std::sync::{Mutex, PoisonError};

use tauri::ipc::Response;
use tauri::{AppHandle, DragDropEvent, Emitter, Manager, Runtime, State, Window, WindowEvent};
use tauri_plugin_dialog::{DialogExt, FilePath};

use crate::documents::{Documents, Opened};
use crate::errors::AppError;

/// Event with an [`Opened`] after files were dropped on the window.
pub const DROPPED_EVENT: &str = "documents-dropped";

/// Event without content when [`handed_documents`] has files.
pub const HANDED_EVENT: &str = "documents-handed";

/// Files that the system gave to the running app, until the interface asks for them. They can come
/// before the interface listens, as when several files are opened at once.
#[derive(Debug, Default)]
pub struct Handed(Mutex<Vec<PathBuf>>);

impl Handed {
    fn add(&self, paths: Vec<PathBuf>) {
        let mut waiting = self.0.lock().unwrap_or_else(PoisonError::into_inner);
        waiting.extend(paths);
    }

    fn take(&self) -> Vec<PathBuf> {
        std::mem::take(&mut *self.0.lock().unwrap_or_else(PoisonError::into_inner))
    }
}

/// Takes files that the person opened in the file manager while the app runs, tells the interface and
/// brings the window to the front. Without files it only does the last.
pub fn hand_over<R: Runtime>(app: &AppHandle<R>, paths: Vec<PathBuf>) {
    let has_files = !paths.is_empty();
    app.state::<Handed>().add(paths);
    if has_files && let Err(error) = app.emit(HANDED_EVENT, ()) {
        log::error!("The interface was not told about files from outside: {error}");
    }
    // While the app starts there is no window yet.
    if let Some(window) = app.get_webview_window("main") {
        let shown = window.unminimize().and_then(|()| window.set_focus());
        if let Err(error) = shown {
            log::warn!("The window did not come to the front: {error}");
        }
    }
}

/// Opens the files that came while the app runs. Each is given once.
///
/// # Errors
///
/// Never fails as a whole, like [`pick_documents`].
#[tauri::command(async)]
pub fn handed_documents(
    documents: State<'_, Documents>,
    handed: State<'_, Handed>,
) -> Result<Opened, AppError> {
    Ok(documents.open(&handed.take()))
}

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
pub(crate) fn files_in(arguments: impl Iterator<Item = std::ffi::OsString>) -> Vec<PathBuf> {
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

    #[test]
    fn gives_files_from_outside_once() {
        let handed = Handed::default();
        handed.add(vec!["a.pdf".into()]);
        handed.add(vec!["b.pdf".into()]);
        assert_eq!(
            handed.take(),
            [PathBuf::from("a.pdf"), PathBuf::from("b.pdf")]
        );
        assert!(handed.take().is_empty());
    }
}
