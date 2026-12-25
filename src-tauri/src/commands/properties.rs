//! Lists the fonts of a document, and makes a new file that says something else about itself.

use tauri::{Runtime, State, Window};

use super::marks::choose_target;
use crate::documents::{Documents, Opened, Source};
use crate::errors::AppError;
use crate::helper::Helper;
use crate::helper::properties::{Description, Font};

/// Lists the fonts of a document as it was opened. The password is needed for a protected document and
/// not kept.
///
/// # Errors
///
/// As [`Documents::fonts`].
#[tauri::command(async)]
pub fn read_fonts(
    documents: State<'_, Documents>,
    helper: State<'_, Helper>,
    id: u32,
    password: Option<String>,
) -> Result<Vec<Font>, AppError> {
    documents
        .fonts(&helper, id, password)
        .inspect_err(|error| log::error!("The fonts cannot be read: {error}"))
}

/// Asks where to save, writes the document there with another title, author, subject or keywords and
/// opens the new file. Gives nothing when the person cancels.
///
/// # Errors
///
/// As [`Documents::describe`].
#[tauri::command(async)]
pub fn describe_document<R: Runtime>(
    window: Window<R>,
    documents: State<'_, Documents>,
    helper: State<'_, Helper>,
    source: Source,
    description: Description,
    name: String,
) -> Result<Opened, AppError> {
    let (path, _) = documents.file_of(source.id)?;
    let Some(target) = choose_target(&window, path.parent(), &name) else {
        return Ok(Opened::default());
    };
    documents
        .describe(&helper, source, description, &target)
        .inspect_err(|error| {
            log::error!("A file with another description was not made: {error}")
        })?;
    Ok(documents.open(&[target]))
}
