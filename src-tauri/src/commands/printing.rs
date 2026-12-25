//! Printing: the printers of this computer and what they can do, and a job that gets one drawn sheet
//! after the other. On macOS only the paper of the print window is chosen here.

use serde::{Deserialize, Serialize};
use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, Runtime, State};

use crate::errors::AppError;
use crate::printing::{self, Abilities, Press, Printer, Sheet, Ticket};

/// Header that says what the sheet is, as JSON.
const ABOUT_HEADER: &str = "sheet";

/// Where Windows shows the printers and adds new ones.
#[cfg(windows)]
const PRINTER_SETTINGS: &str = "ms-settings:printers";

/// What the interface says about a sheet.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct About {
    job: u32,
    width: u32,
    height: u32,
    /// Whether the paper lies on its side.
    is_turned: bool,
}

/// Lists the printers.
///
/// # Errors
///
/// As [`printing::printers`].
#[tauri::command(async)]
pub fn list_printers() -> Result<Vec<Printer>, AppError> {
    printing::printers().inspect_err(|error| log::error!("No printers were listed: {error}"))
}

/// Tells what a printer can do, and which edges of a paper it cannot reach. Without a known paper it
/// is about the usual one.
///
/// # Errors
///
/// As [`printing::abilities`].
#[tauri::command(async)]
pub fn describe_printer(printer: &str, paper: Option<i16>) -> Result<Abilities, AppError> {
    printing::abilities(printer, paper)
        .inspect_err(|error| log::error!("A printer was not described: {error}"))
}

/// Begins to print and gives the number of the job, or nothing when the person cancels a question of
/// the printer, such as where to save a PDF.
///
/// # Errors
///
/// As [`Press::start`].
#[tauri::command(async)]
pub fn start_printing(press: State<'_, Press>, ticket: Ticket) -> Result<Option<u32>, AppError> {
    press
        .start(ticket)
        .inspect_err(|error| log::error!("Printing did not begin: {error}"))
}

/// Prints a sheet. The body of the request is its pixels, four bytes each.
///
/// # Errors
///
/// As [`Press::print`], and `INTERNAL` when the request is wrong.
#[tauri::command(async)]
pub fn print_sheet(press: State<'_, Press>, request: Request<'_>) -> Result<(), AppError> {
    let wrong = || AppError::Internal("the sheet is not complete".into());
    let InvokeBody::Raw(pixels) = request.body() else {
        return Err(wrong());
    };
    let about = request.headers().get(ABOUT_HEADER);
    let about = about.and_then(|value| serde_json::from_slice(value.as_bytes()).ok());
    let about: About = about.ok_or_else(wrong)?;
    let sheet = Sheet::new(about.width, about.height, about.is_turned, pixels.clone());
    press
        .print(about.job, sheet.ok_or_else(wrong)?)
        .inspect_err(|error| log::error!("A sheet was not printed: {error}"))
}

/// Ends a job, or throws it away.
///
/// # Errors
///
/// As [`Press::finish`]. Throwing away never fails.
#[tauri::command(async)]
pub fn end_printing(press: State<'_, Press>, job: u32, is_stopped: bool) -> Result<(), AppError> {
    if is_stopped {
        press.stop(job);
        return Ok(());
    }
    press
        .finish(job)
        .inspect_err(|error| log::error!("Printing did not end: {error}"))
}

/// Opens the place in the settings of Windows where printers are added.
///
/// # Errors
///
/// `INTERNAL` when it does not open, and always on other systems, whose print window has it.
#[tauri::command(async)]
pub fn open_printer_settings() -> Result<(), AppError> {
    #[cfg(windows)]
    let result = tauri_plugin_opener::open_url(PRINTER_SETTINGS, None::<&str>)
        .map_err(|_| AppError::Internal("the settings do not open".into()));
    #[cfg(not(windows))]
    let result = Err(AppError::Internal("only Windows has these settings".into()));
    result
}

/// The paper of the print window of macOS, in points.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct PaperSize {
    width: f64,
    height: f64,
}

/// Chooses the paper that the print window of macOS begins with, when one is given, and tells which it
/// has now, upright. Gives nothing on other systems.
///
/// # Errors
///
/// `INTERNAL` when the size is wrong or the app is ending.
#[tauri::command(async)]
pub fn window_paper<R: Runtime>(
    app: AppHandle<R>,
    paper: Option<PaperSize>,
) -> Result<Option<PaperSize>, AppError> {
    let is_right = |side: f64| (1.0..=20_000.0).contains(&side);
    if paper.is_some_and(|paper| !is_right(paper.width) || !is_right(paper.height)) {
        return Err(AppError::Internal("the size of the paper is wrong".into()));
    }
    #[cfg(target_os = "macos")]
    {
        let (send, receive) = std::sync::mpsc::sync_channel(1);
        app.run_on_main_thread(move || {
            if let Some(PaperSize { width, height }) = paper {
                printing::mac::choose_paper(width, height);
            }
            // Nobody waits any more only when the app is ending.
            let _ = send.send(printing::mac::paper());
        })
        .map_err(|error| AppError::Internal(error.to_string()))?;
        let (width, height) = receive
            .recv()
            .map_err(|_| AppError::Internal("the app is ending".into()))?;
        Ok(Some(PaperSize { width, height }))
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = app;
        Ok(None)
    }
}
