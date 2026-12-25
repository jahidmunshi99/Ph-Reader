//! Sends finished sheets to a printer. The interface draws them, so that paper looks like the screen;
//! this side only knows printers, paper and pictures.
//!
//! Only Windows prints this way. On macOS the print window of the system does it, and this module
//! tells it which paper was chosen.

#[cfg(target_os = "macos")]
pub mod mac;
#[cfg(not(windows))]
mod none;
#[cfg(windows)]
mod windows;

use std::path::PathBuf;
use std::sync::mpsc::{Receiver, SyncSender, sync_channel};
use std::sync::{Mutex, PoisonError};
use std::thread;

use serde::{Deserialize, Serialize};

#[cfg(not(windows))]
use none as system;
#[cfg(windows)]
use windows as system;

use crate::errors::AppError;

/// The longest side of a sheet in pixels.
const LONGEST_SIDE: u32 = 16_000;
/// The most pixels of a sheet. Its picture then needs 400 MB.
const MOST_PIXELS: usize = 100_000_000;
/// The most copies that can be asked for.
const MOST_COPIES: u16 = 999;

/// Whether a printer can work now, as far as the system knows.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum State {
    /// Nothing speaks against it.
    Ready,
    /// It is switched off or not connected.
    Offline,
    /// Someone has stopped it for a while.
    Paused,
    /// It needs a person, for example for paper or toner.
    NeedsHelp,
}

/// A printer that is set up on this computer.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Printer {
    /// Its name, which is also how it is found.
    pub name: String,
    /// Whether the person uses it when nothing else is chosen.
    pub is_default: bool,
    /// Whether it can work.
    pub state: State,
}

/// A size of paper, upright as the printer takes it. In points of 1/72 inch.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Paper {
    /// The number that the driver of the printer gave it.
    pub id: i16,
    /// The name that the driver gave it.
    pub name: String,
    /// Its width.
    pub width: f64,
    /// Its height.
    pub height: f64,
}

/// The edges of the paper that the printer cannot reach, in points.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[allow(missing_docs)]
pub struct Margins {
    pub left: f64,
    pub top: f64,
    pub right: f64,
    pub bottom: f64,
}

/// Which sides of the paper are used, and how it is turned over.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Sides {
    /// Only the front.
    One,
    /// Both, turned like a book.
    LongEdge,
    /// Both, turned like a calendar.
    ShortEdge,
}

/// What a printer can do.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Abilities {
    /// The paper it knows.
    pub papers: Vec<Paper>,
    /// The paper that [`Self::margins`] is about: the wanted one, or else the usual one.
    pub paper: i16,
    /// What it cannot reach.
    pub margins: Margins,
    /// Whether it can print on both sides.
    pub has_both_sides: bool,
    /// What the person has set as usual for it.
    pub sides: Sides,
    /// How many copies it makes on its own, set after set. 1 when it cannot.
    pub most_copies: u16,
}

/// How a document is printed.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Ticket {
    /// Name of the printer.
    pub printer: String,
    /// [`Paper::id`].
    pub paper: i16,
    /// How many copies the printer makes on its own.
    pub copies: u16,
    /// Which sides are used.
    pub sides: Sides,
    /// Whether only black is used.
    pub is_gray: bool,
    /// What the list of the printer shows, usually the name of the file.
    pub title: String,
    /// A file to print into instead of asking for one. Only for tests.
    #[serde(skip)]
    pub output: Option<PathBuf>,
}

/// One side of paper, drawn from edge to edge.
#[derive(Debug)]
#[cfg_attr(not(windows), allow(dead_code, reason = "only Windows prints sheets"))]
pub struct Sheet {
    width: u32,
    height: u32,
    /// Whether the paper lies on its side.
    is_turned: bool,
    pixels: Vec<u8>,
}

impl Sheet {
    /// Takes the pixels from the upper left corner, four bytes each: red, green, blue and one that does
    /// not count. Gives nothing when they cannot be a picture.
    pub fn new(width: u32, height: u32, is_turned: bool, pixels: Vec<u8>) -> Option<Self> {
        let sides = 1..=LONGEST_SIDE;
        let count = width as usize * height as usize;
        let is_right = sides.contains(&width) && sides.contains(&height) && count <= MOST_PIXELS;
        (is_right && pixels.len() == count * 4).then_some(Self {
            width,
            height,
            is_turned,
            pixels,
        })
    }

    /// Gives the pixels as Windows wants them: blue, green, red, and rows with a multiple of four
    /// bytes.
    #[cfg(any(windows, test))]
    fn to_bgr(&self) -> Vec<u8> {
        let width = self.width as usize;
        let row_length = (width * 3).next_multiple_of(4);
        let mut rows = Vec::with_capacity(row_length * self.height as usize);
        for row in self.pixels.chunks_exact(width * 4) {
            let end = rows.len() + row_length;
            rows.extend(
                row.chunks_exact(4)
                    .flat_map(|pixel| [pixel[2], pixel[1], pixel[0]]),
            );
            rows.resize(end, 0);
        }
        rows
    }
}

/// Lists the printers of this computer.
///
/// # Errors
///
/// `PRINTER_FAILED` when the system does not answer.
pub fn printers() -> Result<Vec<Printer>, AppError> {
    system::printers()
}

/// Asks what a printer can do. A printer in the network can take some seconds.
///
/// # Errors
///
/// `PRINTER_FAILED` when it is gone or its driver does not answer.
pub fn abilities(printer: &str, paper: Option<i16>) -> Result<Abilities, AppError> {
    system::abilities(printer, paper)
}

/// What the thread of a job is asked to do, and where it answers.
type Request = (Task, SyncSender<Result<(), AppError>>);

enum Task {
    Print(Sheet),
    Finish,
}

/// The document that is being printed. There is at most one.
///
/// The system wants all steps of a job in one place, so each job has a thread of its own. When this
/// side lets go of the thread before the end, the job is thrown away.
#[derive(Debug, Default)]
pub struct Press(Mutex<Running>);

#[derive(Debug, Default)]
struct Running {
    /// Number of the last job.
    last: u32,
    requests: Option<SyncSender<Request>>,
}

impl Press {
    /// Begins a job and gives its number, or nothing when the person cancelled a question of the
    /// printer, such as where to save a PDF. A job that was not finished is thrown away.
    ///
    /// # Errors
    ///
    /// `PRINTER_FAILED` when the printer does not take it, `INTERNAL` when the ticket is wrong.
    pub fn start(&self, ticket: Ticket) -> Result<Option<u32>, AppError> {
        if !(1..=MOST_COPIES).contains(&ticket.copies) {
            return Err(AppError::Internal("the number of copies is wrong".into()));
        }
        self.lock().requests = None;
        let (requests, received) = sync_channel(0);
        let (started, start) = sync_channel(1);
        thread::Builder::new()
            .name("printing".into())
            .spawn(move || work(&ticket, &started, &received))
            .map_err(|error| AppError::Internal(error.to_string()))?;
        // The lock is free while the printer asks the person something.
        if !start.recv().map_err(|_| ended())?? {
            return Ok(None);
        }
        let mut running = self.lock();
        running.last += 1;
        running.requests = Some(requests);
        Ok(Some(running.last))
    }

    /// Prints a sheet.
    ///
    /// # Errors
    ///
    /// `PRINTER_FAILED` when the printer does not take it, or when the job was stopped.
    pub fn print(&self, job: u32, sheet: Sheet) -> Result<(), AppError> {
        self.ask(job, Task::Print(sheet))
    }

    /// Ends a job. The printer has everything then.
    ///
    /// # Errors
    ///
    /// As [`Self::print`].
    pub fn finish(&self, job: u32) -> Result<(), AppError> {
        let result = self.ask(job, Task::Finish);
        self.stop(job);
        result
    }

    /// Throws a job away. Sheets that the printer has already begun can still come out.
    pub fn stop(&self, job: u32) {
        let mut running = self.lock();
        if running.last == job {
            running.requests = None;
        }
    }

    fn ask(&self, job: u32, task: Task) -> Result<(), AppError> {
        let requests = {
            let running = self.lock();
            let requests = running.requests.clone();
            requests.filter(|_| running.last == job).ok_or_else(ended)?
        };
        let (answer, answered) = sync_channel(1);
        requests.send((task, answer)).map_err(|_| ended())?;
        answered.recv().map_err(|_| ended())?
    }

    fn lock(&self) -> std::sync::MutexGuard<'_, Running> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

fn ended() -> AppError {
    AppError::PrinterFailed("the job has ended".into())
}

/// Does the steps of one job until it is finished, fails, or nobody asks any more. The job throws
/// itself away when it is dropped before its end.
fn work(
    ticket: &Ticket,
    started: &SyncSender<Result<bool, AppError>>,
    requests: &Receiver<Request>,
) {
    let mut job = match system::Job::start(ticket) {
        Ok(Some(job)) => job,
        Ok(None) => {
            let _ = started.send(Ok(false));
            return;
        }
        Err(error) => {
            let _ = started.send(Err(error));
            return;
        }
    };
    if started.send(Ok(true)).is_err() {
        return;
    }
    while let Ok((task, answer)) = requests.recv() {
        let result = match task {
            Task::Print(sheet) => job.print(&sheet),
            Task::Finish => {
                let _ = answer.send(job.finish());
                return;
            }
        };
        let has_failed = result.is_err();
        // Without anyone to hear the answer the next request does not come either.
        let _ = answer.send(result);
        if has_failed {
            return;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn takes_only_whole_pictures() {
        assert!(Sheet::new(2, 1, false, vec![0; 8]).is_some());
        for (width, height, length) in [(2, 1, 7), (0, 1, 0), (2, 2, 8), (16_001, 1, 64_004)] {
            assert!(Sheet::new(width, height, false, vec![0; length]).is_none());
        }
    }

    #[test]
    fn changes_the_order_of_colours_and_fills_rows() {
        let pixels = vec![1, 2, 3, 255, 4, 5, 6, 255, 7, 8, 9, 255, 10, 11, 12, 255];
        let sheet = Sheet::new(2, 2, false, pixels).unwrap();
        assert_eq!(
            sheet.to_bgr(),
            [3, 2, 1, 6, 5, 4, 0, 0, 9, 8, 7, 12, 11, 10, 0, 0]
        );
    }

    #[test]
    fn a_job_that_is_not_running_takes_nothing() {
        let press = Press::default();
        let sheet = Sheet::new(1, 1, false, vec![0; 4]).unwrap();
        assert_eq!(press.print(1, sheet).unwrap_err().code(), "PRINTER_FAILED");
        assert_eq!(press.finish(0).unwrap_err().code(), "PRINTER_FAILED");
        press.stop(1);
    }

    #[test]
    fn a_printer_that_is_not_there_is_an_error() {
        let ticket = Ticket {
            printer: "No such printer".into(),
            paper: 9,
            copies: 1,
            sides: Sides::One,
            is_gray: false,
            title: "Test".into(),
            output: None,
        };
        let start = |copies| {
            Press::default().start(Ticket {
                copies,
                ..ticket.clone()
            })
        };
        assert_eq!(start(1).unwrap_err().code(), "PRINTER_FAILED");
        assert_eq!(start(0).unwrap_err().code(), "INTERNAL");
        assert_eq!(
            abilities("No such printer", None).unwrap_err().code(),
            "PRINTER_FAILED"
        );
    }
}
