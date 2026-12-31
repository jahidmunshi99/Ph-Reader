//! The files that were opened last, for Home. The interface gets no paths, only a number for each.

use serde::Serialize;
use tauri::{AppHandle, Runtime, State, Window};

use super::documents::{PDF, choose};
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
    /// Its number while it is open.
    document_id: Option<u32>,
    name: String,
    page_count: u32,
    is_protected: bool,
    is_starred: bool,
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
    documents: State<'_, Documents>,
) -> Result<Vec<Recent>, AppError> {
    let files = store.open(&app, |database| recent::list(&database.connection))?;
    // After the database is free again, because asking a slow disk can take long.
    let listed = files.into_iter().map(|file| Recent {
        id: file.id,
        document_id: documents.id_of(&file.path),
        is_missing: !file.path.is_file(),
        name: file.name,
        page_count: file.page_count,
        is_protected: file.is_protected,
        is_starred: file.is_starred,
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

/// Tells at which page an open document was left the last time, or nothing when that is not known or
/// the person switched it off.
///
/// # Errors
///
/// `INTERNAL` when the document is not open, `STORAGE` when the list cannot be read.
#[tauri::command(async)]
pub fn last_page<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, Store>,
    documents: State<'_, Documents>,
    id: u32,
) -> Result<Option<u32>, AppError> {
    let (path, _) = documents.file_of(id)?;
    store.open(&app, |database| {
        if !settings::load(&database.connection)?.continue_reading {
            return Ok(None);
        }
        recent::last_page(&database.connection, &path)
    })
}

/// Writes down the page of an open document, unless the person switched that off. A document that is
/// not on the list is left out.
///
/// # Errors
///
/// `INTERNAL` when the document is not open, `STORAGE` when it cannot be written.
#[tauri::command(async)]
pub fn leave_page<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, Store>,
    documents: State<'_, Documents>,
    id: u32,
    page: u32,
) -> Result<(), AppError> {
    let (path, _) = documents.file_of(id)?;
    store.open(&app, |database| {
        if !settings::load(&database.connection)?.continue_reading {
            return Ok(());
        }
        recent::leave_at(&database.connection, &path, page)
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

/// Marks a file of the list with a star, or takes the star away.
///
/// # Errors
///
/// `STORAGE` when it cannot be written.
#[tauri::command(async)]
pub fn star_recent<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, Store>,
    id: i64,
    is_starred: bool,
) -> Result<(), AppError> {
    store.open(&app, |database| {
        recent::star(&database.connection, id, is_starred)
    })
}

/// Lets the person show where a moved file is now, and opens it. The list gets its new place.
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
    let Some(path) = choose(&app, &window, PDF, false).pop() else {
        return Ok(Opened::default());
    };
    let opened = documents.open(&[path]);
    if let Some(document) = opened.documents.first() {
        let (path, name) = documents.file_of(document.id)?;
        store.open(&app, |database| {
            recent::relocate(&mut database.connection, id, &path, &name)
        })?;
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
