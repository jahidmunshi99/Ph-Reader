//! The files that were opened last, for Home. The interface gets no paths, only a number for each.

use serde::Serialize;
use tauri::{AppHandle, Runtime, State, Window};

use super::documents::choose;
use super::settings::Store;
use crate::database::{recent, settings};
use crate::documents::{Documents, Opened};
use crate::errors::AppError;

/// Pictures for each file.
const MOST_PREVIEWS: usize = 2;
/// Characters of one picture. They are about 10,000; a photograph can take more.
const LONGEST_PREVIEW: usize = 100_000;
const PREVIEW_START: &str = "data:image/jpeg;base64,";

/// A file on the list.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Recent {
    id: i64,
    name: String,
    page_count: u32,
    is_protected: bool,
    /// Whether the file is not where it was.
    is_missing: bool,
    previews: Vec<String>,
    opened_at: String,
}

/// Lists the files, the newest first.
///
/// # Errors
///
/// `STORAGE` when the list cannot be read.
#[tauri::command(async)]
pub fn recent_documents<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, Store>,
) -> Result<Vec<Recent>, AppError> {
    let files = store.open(&app, |database| recent::list(&database.connection))?;
    // After the database is free again, because asking a slow disk can take long.
    let listed = files.into_iter().map(|file| Recent {
        id: file.id,
        is_missing: !file.path.is_file(),
        name: file.name,
        page_count: file.page_count,
        is_protected: file.is_protected,
        previews: file.previews,
        opened_at: file.opened_at,
    });
    Ok(listed.collect())
}

/// Puts an open document at the top of the list, unless the person switched that off. Previews of a
/// protected document are never kept.
///
/// # Errors
///
/// `INTERNAL` when the document is not open or a preview is not a small JPEG, `STORAGE` when it
/// cannot be written.
#[tauri::command(async)]
pub fn remember_document<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, Store>,
    documents: State<'_, Documents>,
    id: u32,
    page_count: u32,
    is_protected: bool,
    previews: Vec<String>,
) -> Result<(), AppError> {
    if previews.len() > MOST_PREVIEWS || !previews.iter().all(|preview| is_preview(preview)) {
        return Err(AppError::Internal("wrong previews".into()));
    }
    let (path, name) = documents.file_of(id)?;
    log::info!(
        "A document was opened: {page_count} pages, {} previews drawn",
        previews.len()
    );
    store.open(&app, |database| {
        let settings = settings::load(&database.connection)?;
        if !settings.remember_files {
            return Ok(());
        }
        let has_previews = settings.show_previews && !is_protected;
        let kept = if has_previews { &previews[..] } else { &[] };
        let connection = &mut database.connection;
        recent::remember(connection, &path, &name, page_count, is_protected, kept)
    })
}

fn is_preview(text: &str) -> bool {
    text.len() <= LONGEST_PREVIEW
        && text.strip_prefix(PREVIEW_START).is_some_and(|data| {
            data.bytes()
                .all(|byte| byte.is_ascii_alphanumeric() || b"+/=".contains(&byte))
        })
}

/// Opens a file of the list.
///
/// # Errors
///
/// `STORAGE` when the list cannot be read. A file that cannot be opened is in [`Opened::failures`].
#[tauri::command(async)]
pub fn open_recent<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, Store>,
    documents: State<'_, Documents>,
    id: i64,
) -> Result<Opened, AppError> {
    let path = store.open(&app, |database| recent::path_of(&database.connection, id))?;
    Ok(documents.open(path.as_slice()))
}

/// Lets the person show where a moved file is now, and opens it. Its old place leaves the list; the
/// new one is added like every document that is opened.
///
/// # Errors
///
/// `STORAGE` when the list cannot be written.
#[tauri::command(async)]
pub fn locate_recent<R: Runtime>(
    app: AppHandle<R>,
    window: Window<R>,
    store: State<'_, Store>,
    documents: State<'_, Documents>,
    id: i64,
) -> Result<Opened, AppError> {
    let Some(path) = choose(&app, &window, false).pop() else {
        return Ok(Opened::default());
    };
    let opened = documents.open(&[path]);
    if !opened.documents.is_empty() {
        store.open(&app, |database| recent::forget(&database.connection, id))?;
    }
    Ok(opened)
}

/// Removes the whole list with its previews. The files themselves are not touched.
///
/// # Errors
///
/// `STORAGE` when it cannot be written.
#[tauri::command(async)]
pub fn clear_recent<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, Store>,
) -> Result<(), AppError> {
    store.open(&app, |database| recent::clear(&database.connection))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn takes_only_small_jpeg_pictures() {
        assert!(is_preview("data:image/jpeg;base64,/9j/4AAQ+w=="));
        assert!(!is_preview("data:image/svg+xml;base64,PHN2Zz4="));
        assert!(!is_preview("https://example.com/a.jpg"));
        assert!(!is_preview("data:image/jpeg;base64,\"><b>"));
        let long = format!("{PREVIEW_START}{}", "A".repeat(LONGEST_PREVIEW));
        assert!(!is_preview(&long));
    }
}
