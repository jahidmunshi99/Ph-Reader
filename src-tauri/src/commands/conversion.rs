//! Export and conversion: pictures of pages, new documents from pictures, words and office files, and
//! smaller copies.

use std::path::PathBuf;
use std::sync::{Mutex, PoisonError};

use serde::{Deserialize, Serialize};
use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, Manager, Runtime, State, Window};
use tauri_plugin_dialog::DialogExt;

use super::documents::{FileKind, choose};
use super::marks::choose_target;
use super::pictures;
use super::settings::Store;
use crate::database::settings;
use crate::documents::{Documents, Opened, Source};
use crate::errors::AppError;
use crate::helper::Helper;
use crate::helper::creating::NewPage;
use crate::helper::marks::Mark;
use crate::office::{self, Office};

/// Header that says what the picture is, as JSON in which everything but ASCII is escaped.
const ABOUT_HEADER: &str = "about";

/// The files that were made while the app runs, so that the interface can show one without knowing
/// where it is.
#[derive(Debug, Default)]
pub struct Made(Mutex<Vec<PathBuf>>);

impl Made {
    pub(super) fn add(&self, path: PathBuf) -> usize {
        let mut list = self.0.lock().unwrap_or_else(PoisonError::into_inner);
        list.push(path);
        list.len()
    }

    fn get(&self, number: usize) -> Option<PathBuf> {
        let list = self.0.lock().unwrap_or_else(PoisonError::into_inner);
        list.get(number.checked_sub(1)?).cloned()
    }
}

/// What the interface says about a picture that it made.
#[derive(Debug, Deserialize)]
struct About {
    /// The document it comes from.
    document: u32,
    /// The name that the person wants, without a folder and an ending.
    name: String,
}

/// A new file.
#[derive(Debug, Serialize)]
pub struct Saved {
    /// Its name.
    name: String,
    /// Its number for [`show_file`].
    file: usize,
}

impl Saved {
    /// Remembers a file that was just written.
    pub(super) fn new(path: PathBuf, made: &Made) -> Self {
        let name = path.file_name().unwrap_or(path.as_os_str());
        Self {
            name: name.to_string_lossy().into_owned(),
            file: made.add(path),
        }
    }
}

/// A new document that is open now.
#[derive(Debug, Default, Serialize)]
pub struct Written {
    #[serde(flatten)]
    opened: Opened,
    /// Its number for [`show_file`] and [`open_file`]; none when the person cancelled.
    file: Option<usize>,
}

impl Written {
    /// Opens a document that was just written, and remembers where it is.
    pub(super) fn open(target: PathBuf, documents: &Documents, made: &Made) -> Self {
        Self {
            opened: documents.open(std::slice::from_ref(&target)),
            file: Some(made.add(target)),
        }
    }
}

/// Writes a picture, which is the body of the request, into the folder that `parts_folder` gives. No
/// file is replaced.
///
/// # Errors
///
/// As [`Documents::save_picture`], and `INTERNAL` when the request is wrong.
#[tauri::command(async)]
pub fn save_picture(
    documents: State<'_, Documents>,
    made: State<'_, Made>,
    request: Request<'_>,
) -> Result<Saved, AppError> {
    let wrong = || AppError::Internal("the picture is not complete".into());
    let InvokeBody::Raw(content) = request.body() else {
        return Err(wrong());
    };
    let about = request.headers().get(ABOUT_HEADER);
    let about = about.and_then(|value| serde_json::from_slice(value.as_bytes()).ok());
    let about: About = about.ok_or_else(wrong)?;
    let path = documents
        .save_picture(about.document, &about.name, content)
        .inspect_err(|error| log::error!("A picture was not saved: {error}"))?;
    Ok(Saved::new(path, &made))
}

/// Opens a document that was made while the app runs, also when it was closed since.
///
/// # Errors
///
/// Never fails as a whole, like `pick_documents`; `INTERNAL` when there is no such number.
#[tauri::command(async)]
pub fn open_file(
    documents: State<'_, Documents>,
    made: State<'_, Made>,
    file: usize,
) -> Result<Opened, AppError> {
    let path = made
        .get(file)
        .ok_or_else(|| AppError::Internal("no such file was made".into()))?;
    Ok(documents.open(&[path]))
}

/// Shows a file that was made while the app runs in the file manager of the system.
///
/// # Errors
///
/// `FILE_NOT_FOUND` when it is not there any more.
#[tauri::command(async)]
pub fn show_file(made: State<'_, Made>, file: usize) -> Result<(), AppError> {
    let path = made.get(file).filter(|path| path.exists());
    let path = path.ok_or(AppError::FileNotFound)?;
    tauri_plugin_opener::reveal_item_in_dir(path)
        .map_err(|_| AppError::Internal("the folder cannot be shown".into()))
}

/// What a new document can be made from.
#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Material {
    /// Pictures, for one page each.
    Pictures,
    /// A file with nothing but words.
    Text,
    /// A file of an office program.
    Office,
}

impl Material {
    fn kind(self) -> FileKind {
        match self {
            Self::Pictures => ("PNG, JPEG, WebP, GIF, BMP", pictures::ENDINGS),
            Self::Text => ("Text", &["txt", "md", "log", "csv"]),
            Self::Office => (
                "Word, Excel, PowerPoint, OpenDocument, RTF",
                office::ENDINGS,
            ),
        }
    }
}

/// Shows the file dialog for what a new document is made from. Close each file like a document.
///
/// # Errors
///
/// Never fails as a whole; files that cannot be opened are in [`Opened::failures`].
#[tauri::command(async)]
pub fn pick_material<R: Runtime>(
    app: AppHandle<R>,
    window: Window<R>,
    documents: State<'_, Documents>,
    material: Material,
) -> Result<Opened, AppError> {
    let is_several = matches!(material, Material::Pictures);
    let chosen = choose(&app, &window, material.kind(), is_several);
    Ok(documents.open_sources(&chosen))
}

/// Asks where to save, writes a new document there and opens it. Gives nothing when the person
/// cancels. `id` is a file it is made from.
///
/// # Errors
///
/// As [`Documents::create`].
#[tauri::command(async)]
pub fn create_document<R: Runtime>(
    window: Window<R>,
    documents: State<'_, Documents>,
    helper: State<'_, Helper>,
    id: u32,
    pages: Vec<NewPage>,
    objects: Vec<Mark>,
    name: String,
) -> Result<Opened, AppError> {
    let (path, _) = documents.file_of(id)?;
    let Some(target) = choose_target(&window, path.parent(), &name) else {
        return Ok(Opened::default());
    };
    documents
        .create(&helper, pages, objects, &target)
        .inspect_err(|error| log::error!("A new document was not made: {error}"))?;
    Ok(documents.open(&[target]))
}

/// What came of [`shrink_document`].
#[derive(Debug, Serialize)]
pub struct Shrunk {
    /// The smaller file; empty when the person cancels or it would not be smaller.
    opened: Opened,
    /// Bytes of the document as it was opened.
    before: u64,
    /// Bytes of the smaller file, also when it was not saved.
    after: u64,
}

/// Makes a copy of a document that takes less space, asks where to save it and opens it. It only asks
/// when the copy is smaller.
///
/// # Errors
///
/// As [`Documents::shrink`] and [`Documents::keep`].
#[tauri::command(async)]
pub fn shrink_document<R: Runtime>(
    window: Window<R>,
    documents: State<'_, Documents>,
    helper: State<'_, Helper>,
    source: Source,
    name: String,
) -> Result<Shrunk, AppError> {
    let (path, _) = documents.file_of(source.id)?;
    let shrunk = documents
        .shrink(&helper, source)
        .inspect_err(|error| log::error!("A smaller file was not made: {error}"))?;
    let mut opened = Opened::default();
    if let Some(file) = &shrunk.file
        && let Some(target) = choose_target(&window, path.parent(), &name)
    {
        documents
            .keep(file, &target)
            .inspect_err(|error| log::error!("A smaller file was not saved: {error}"))?;
        opened = documents.open(&[target]);
    }
    Ok(Shrunk {
        opened,
        before: shrunk.before,
        after: shrunk.after,
    })
}

/// Tells if LibreOffice is on this computer. With `is_choosing` the person first says where it is;
/// that is remembered when LibreOffice is there.
///
/// # Errors
///
/// `STORAGE` when the choice cannot be remembered.
#[tauri::command(async)]
pub fn find_office<R: Runtime>(
    app: AppHandle<R>,
    window: Window<R>,
    store: State<'_, Store>,
    is_choosing: bool,
) -> Result<bool, AppError> {
    if is_choosing {
        let dialog = window.dialog().file();
        // The dialog belongs to the window, except on Linux, where only tests run.
        #[cfg(any(windows, target_os = "macos"))]
        let dialog = dialog.set_parent(&window);
        let chosen = dialog.blocking_pick_file();
        let program = chosen
            .and_then(|file| file.into_path().ok())
            .and_then(|path| office::program_at(&path));
        if let Some(program) = &program {
            store.open(&app, |database| {
                settings::save_office(&database.connection, program)
            })?;
        }
    }
    Ok(program(&app, &store).is_some())
}

/// Finds LibreOffice. A choice that cannot be read is as good as none.
fn program<R: Runtime>(app: &AppHandle<R>, store: &Store) -> Option<PathBuf> {
    let chosen = store
        .open(app, |database| settings::load_office(&database.connection))
        .inspect_err(|error| log::warn!("The place of LibreOffice cannot be read: {error}"));
    office::find(chosen.ok().flatten().as_deref())
}

/// Asks where to save, converts an office file with LibreOffice and opens the new document. Gives
/// nothing when the person cancels or stops it.
///
/// # Errors
///
/// `OFFICE_NOT_FOUND` when LibreOffice is not there, as [`Office::convert`] and [`Documents::keep`],
/// and `OUTPUT_NOT_VALID` when the new document cannot be read.
#[tauri::command(async)]
pub fn convert_office<R: Runtime>(
    window: Window<R>,
    documents: State<'_, Documents>,
    helper: State<'_, Helper>,
    store: State<'_, Store>,
    office: State<'_, Office>,
    id: u32,
    name: String,
) -> Result<Written, AppError> {
    let (path, _) = documents.file_of(id)?;
    let program = program(window.app_handle(), &store).ok_or(AppError::OfficeNotFound)?;
    let Some(target) = choose_target(&window, path.parent(), &name) else {
        return Ok(Written::default());
    };
    let work = || -> Result<bool, AppError> {
        let Some(converted) = office.convert(&program, &path)? else {
            return Ok(false);
        };
        helper
            .read(&converted.path(), None)
            .map_err(|error| AppError::OutputNotValid(error.to_string()))?;
        documents.keep(&converted.path(), &target)?;
        Ok(true)
    };
    let is_done =
        work().inspect_err(|error| log::error!("An office file was not converted: {error}"))?;
    if is_done {
        Ok(Written::open(target, &documents, &window.state::<Made>()))
    } else {
        Ok(Written::default())
    }
}

/// Stops the office file that is being converted.
///
/// # Errors
///
/// Never fails today; it returns a `Result` so that every command has the same shape.
#[tauri::command]
pub fn stop_office(office: State<'_, Office>) -> Result<(), AppError> {
    office.stop();
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn knows_only_files_that_were_made() {
        let made = Made::default();
        assert_eq!(made.get(0), None);
        assert_eq!(made.get(1), None);
        assert_eq!(made.add("/a.png".into()), 1);
        assert_eq!(made.add("/b.png".into()), 2);
        assert_eq!(made.get(1), Some("/a.png".into()));
        assert_eq!(made.get(3), None);
    }
}
