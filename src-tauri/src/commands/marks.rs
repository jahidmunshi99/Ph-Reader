//! Reads the marks and comments of a document and saves the changes to them.

use std::path::{Path, PathBuf};

use tauri::{Runtime, State, Window};
use tauri_plugin_dialog::DialogExt;

use crate::documents::{Document, Documents};
use crate::errors::AppError;
use crate::helper::marks::Operation;
use crate::helper::{Helper, Reading};

/// Lists the marks and comments. The password is needed for a protected document and not kept.
///
/// # Errors
///
/// As [`Documents::read_marks`].
#[tauri::command(async)]
pub fn read_marks(
    documents: State<'_, Documents>,
    helper: State<'_, Helper>,
    id: u32,
    password: Option<String>,
) -> Result<Reading, AppError> {
    documents
        .read_marks(&helper, id, password)
        .inspect_err(|error| log::error!("The marks cannot be read: {error}"))
}

/// Opens a changed version of a document for looking at. Close it like any document.
///
/// # Errors
///
/// As [`Documents::preview`].
#[tauri::command(async)]
pub fn preview_document(
    documents: State<'_, Documents>,
    helper: State<'_, Helper>,
    id: u32,
    password: Option<String>,
    operations: Vec<Operation>,
) -> Result<Document, AppError> {
    documents
        .preview(&helper, id, password, operations)
        .inspect_err(|error| log::error!("A changed document cannot be shown: {error}"))
}

/// Saves a changed document, in place of its file or where the person says. Returns the document,
/// which has another name then, or nothing when they cancel.
///
/// # Errors
///
/// As [`Documents::save`].
#[tauri::command(async)]
pub fn save_document<R: Runtime>(
    window: Window<R>,
    documents: State<'_, Documents>,
    helper: State<'_, Helper>,
    id: u32,
    password: Option<String>,
    operations: Vec<Operation>,
    is_copy: bool,
) -> Result<Option<Document>, AppError> {
    let (path, name) = documents.file_of(id)?;
    let target = if is_copy {
        choose_target(&window, &path, &name)
    } else {
        Some(path)
    };
    let Some(target) = target else {
        return Ok(None);
    };
    documents
        .save(&helper, id, password, operations, &target)
        .map(Some)
        .inspect_err(|error| log::error!("A document was not saved: {error}"))
}

/// Asks where to save, beginning in the folder of the document.
fn choose_target<R: Runtime>(window: &Window<R>, path: &Path, name: &str) -> Option<PathBuf> {
    let dialog = window
        .dialog()
        .file()
        .add_filter("PDF", &["pdf"])
        .set_file_name(copy_name(name));
    let dialog = match path.parent() {
        Some(folder) => dialog.set_directory(folder),
        None => dialog,
    };
    // The dialog belongs to the window, except on Linux, where only tests run.
    #[cfg(any(windows, target_os = "macos"))]
    let dialog = dialog.set_parent(window);
    dialog.blocking_save_file()?.into_path().ok()
}

/// Suggests a name for a copy, for example "Report (copy).pdf".
fn copy_name(name: &str) -> String {
    let stem = Path::new(name).file_stem().unwrap_or_default();
    format!("{} (copy).pdf", stem.to_string_lossy())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn suggests_another_name_for_a_copy() {
        assert_eq!(copy_name("Report.v2.pdf"), "Report.v2 (copy).pdf");
        assert_eq!(copy_name("রিপোর্ট.PDF"), "রিপোর্ট (copy).pdf");
        assert_eq!(copy_name("noending"), "noending (copy).pdf");
    }
}
