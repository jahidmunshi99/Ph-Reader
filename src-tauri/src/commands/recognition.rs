//! Recognizes the text on pictures of pages, and saves it as a searchable PDF or as plain text.

use serde::Deserialize;
use tauri::ipc::{InvokeBody, Request};
use tauri::{Runtime, State, Window};

use super::attachments::write;
use super::conversion::{Made, Saved, Written};
use super::marks::{choose_file, choose_target};
use crate::documents::{Documents, Source};
use crate::errors::AppError;
use crate::helper::Helper;
use crate::helper::recognized::PageText;
use crate::recognition::{Data, Language, Line, Picture, Recognizer};

/// Header that says what the picture is, as JSON.
const ABOUT_HEADER: &str = "page";

/// What the interface says about the picture of a page.
#[derive(Debug, Deserialize)]
struct About {
    width: u32,
    height: u32,
    /// Pixels for each inch of the page.
    dpi: u32,
    /// The languages of the page, the main one first.
    languages: Vec<Language>,
    data: Data,
}

/// Finds the lines of text on a picture of a page. The body of the request is its pixels, one byte
/// each. Nothing leaves this computer.
///
/// # Errors
///
/// As [`Recognizer::recognize`], and `INTERNAL` when the request is wrong.
#[tauri::command(async)]
pub fn recognize_page(
    recognizer: State<'_, Recognizer>,
    request: Request<'_>,
) -> Result<Vec<Line>, AppError> {
    let InvokeBody::Raw(pixels) = request.body() else {
        return Err(wrong());
    };
    let about = request.headers().get(ABOUT_HEADER);
    let about = about.and_then(|value| serde_json::from_slice(value.as_bytes()).ok());
    let about: About = about.ok_or_else(wrong)?;
    let picture = Picture::new(about.width, about.height, about.dpi, pixels.clone());
    recognizer
        .recognize(&picture.ok_or_else(wrong)?, &about.languages, about.data)
        .inspect_err(|error| log::error!("A page was not recognized: {error}"))
}

fn wrong() -> AppError {
    AppError::Internal("the picture of the page is not complete".into())
}

/// Asks where to save, writes the document there with recognized text on its pages and opens the new
/// file. Gives nothing when the person cancels.
///
/// # Errors
///
/// As [`Documents::recognize`].
#[tauri::command(async)]
pub fn save_recognized<R: Runtime>(
    window: Window<R>,
    documents: State<'_, Documents>,
    helper: State<'_, Helper>,
    made: State<'_, Made>,
    source: Source,
    texts: Vec<PageText>,
    name: String,
) -> Result<Written, AppError> {
    let (path, _) = documents.file_of(source.id)?;
    let Some(target) = choose_target(&window, path.parent(), &name) else {
        return Ok(Written::default());
    };
    documents
        .recognize(&helper, source, texts, &target)
        .inspect_err(|error| log::error!("A searchable file was not made: {error}"))?;
    Ok(Written::open(target, &documents, &made))
}

/// Asks where to save and writes a text there, beginning in the folder of a document. Gives nothing
/// when the person cancels.
///
/// # Errors
///
/// `FILE_NOT_SAVED` when it cannot be written; what was there before stays.
#[tauri::command(async)]
pub fn save_text<R: Runtime>(
    window: Window<R>,
    documents: State<'_, Documents>,
    made: State<'_, Made>,
    id: u32,
    name: String,
    text: String,
) -> Result<Option<Saved>, AppError> {
    let (path, _) = documents.file_of(id)?;
    let Some(target) = choose_file(&window, path.parent(), &name, ("Text", "txt")) else {
        return Ok(None);
    };
    if documents.is_open(&target) {
        return Err(AppError::FileNotSaved("a document is open there".into()));
    }
    write(&target, text.as_bytes())
        .map_err(|error| AppError::FileNotSaved(error.kind().to_string()))
        .inspect_err(|error| log::error!("A text was not saved: {error}"))?;
    Ok(Some(Saved::new(target, &made)))
}
