//! Reads the marks and comments of a document, and saves the changes to them and new objects on its
//! pages.

use std::path::{Path, PathBuf};

use tauri::{Runtime, State, Window};
use tauri_plugin_dialog::DialogExt;

use crate::documents::{Document, Documents, Source};
use crate::errors::AppError;
use crate::helper::marks::Rect;
use crate::helper::redaction::Words;
use crate::helper::{Changes, Helper, Reading};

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

/// Finds out if words of a page can be replaced by others.
///
/// # Errors
///
/// As [`Documents::find_words`].
#[tauri::command(async)]
pub fn find_words(
    documents: State<'_, Documents>,
    helper: State<'_, Helper>,
    source: Source,
    page: u32,
    area: Rect,
) -> Result<Words, AppError> {
    documents
        .find_words(&helper, source, page, area)
        .inspect_err(|error| log::error!("The words of a page cannot be read: {error}"))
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
    changes: Changes,
) -> Result<Document, AppError> {
    documents
        .preview(&helper, id, password, changes)
        .inspect_err(|error| log::error!("A changed document cannot be shown: {error}"))
}

/// Saves a changed document, in place of its file or where the person says. Returns the document,
/// which has another name then, or nothing when they cancel. With `is_again` it goes where the last
/// saving failed, without asking.
///
/// # Errors
///
/// As [`Documents::save`].
#[tauri::command(async)]
// Every argument is a key that the interface sends.
#[allow(clippy::too_many_arguments)]
pub fn save_document<R: Runtime>(
    window: Window<R>,
    documents: State<'_, Documents>,
    helper: State<'_, Helper>,
    id: u32,
    password: Option<String>,
    changes: Changes,
    is_copy: bool,
    is_again: bool,
) -> Result<Option<Document>, AppError> {
    let (path, name) = documents.file_of(id)?;
    let failed = documents.failed_target(id).filter(|_| is_again);
    let target = if failed.is_some() {
        failed
    } else if is_copy {
        choose_target(&window, path.parent(), &copy_name(&name))
    } else {
        Some(path)
    };
    let Some(target) = target else {
        return Ok(None);
    };
    documents
        .save(&helper, id, password, changes, &target)
        .map(Some)
        .inspect_err(|error| log::error!("A document was not saved: {error}"))
}

/// Asks where to save a PDF, beginning in a folder and with a name.
pub(super) fn choose_target<R: Runtime>(
    window: &Window<R>,
    folder: Option<&Path>,
    name: &str,
) -> Option<PathBuf> {
    choose_file(window, folder, name, ("PDF", "pdf"))
}

/// Asks where to save a file of a kind, given by its name and ending.
pub(super) fn choose_file<R: Runtime>(
    window: &Window<R>,
    folder: Option<&Path>,
    name: &str,
    (kind, ending): (&str, &str),
) -> Option<PathBuf> {
    let dialog = window
        .dialog()
        .file()
        .add_filter(kind, &[ending])
        .set_file_name(name);
    let dialog = match folder {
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
