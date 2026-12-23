//! Work on PDF files in a program of its own. The app starts `ph-reader-helper` for every task, sends
//! one [`Request`] as JSON and gets one [`Answer`]. A crash or an endless loop in the PDF engine then
//! costs only that task.
//!
//! The engine here is qpdf. It keeps everything in a file that Ph Reader does not know.

mod appearance;
mod client;
pub mod marks;
mod objects;
mod reading;
mod writing;

use std::io::{self, Read, Write};
use std::path::PathBuf;

use qpdf::{QPdf, QPdfErrorCode};
use serde::{Deserialize, Serialize};

pub use client::Helper;
use marks::{Mark, Operation};

/// Version of the request and the answer. The app and the helper are always installed together, so
/// another version means a broken installation.
pub const VERSION: u32 = 1;

/// A task for the helper.
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Request {
    /// Must be [`VERSION`].
    pub version: u32,
    /// The PDF to read. It is never changed.
    pub source: PathBuf,
    /// Its password, when it has one.
    pub password: Option<String>,
    /// What to do.
    pub work: Work,
}

/// A picture for the content of a page, in files that the helper reads.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Picture {
    /// The name that [`Mark::image`] uses.
    pub id: String,
    /// In pixels.
    pub width: u32,
    /// In pixels.
    pub height: u32,
    /// Whether the data is a JPEG file. Otherwise it is the pixels, compressed with Deflate.
    pub is_jpeg: bool,
    /// Whether it has one value for each pixel and not red, green and blue.
    pub is_gray: bool,
    /// Where the data is.
    pub data: PathBuf,
    /// How much of each pixel is seen, compressed with Deflate, when some are not full.
    pub alpha: Option<PathBuf>,
}

/// Everything that is different in the new version of a document.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Changes {
    /// The changes of marks and comments, in order.
    pub operations: Vec<Operation>,
    /// What is new in the content of pages, the lowest first.
    #[serde(default)]
    pub objects: Vec<Mark>,
    /// The pictures of the objects.
    #[serde(default)]
    pub pictures: Vec<Picture>,
}

/// What the helper can do.
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", tag = "type")]
pub enum Work {
    /// Lists the marks and comments.
    Read,
    /// Writes a new file with changed marks and checks it.
    Write {
        /// Where to write. What is there is replaced.
        target: PathBuf,
        /// What is different.
        #[serde(flatten)]
        changes: Changes,
    },
}

/// The answer of the helper.
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", tag = "type")]
pub enum Answer {
    /// For [`Work::Read`].
    Read(Reading),
    /// The new file is complete and was read again without a difference.
    Written,
    /// Nothing useful was written.
    Failed {
        /// Why.
        problem: Problem,
        /// Technical detail for the log, without text of the document.
        detail: String,
    },
}

/// The marks of a document.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Reading {
    /// All marks, by page and in the order they are drawn.
    pub marks: Vec<Mark>,
    /// Whether a digital signature is in the file, which any change makes invalid.
    pub is_signed: bool,
}

/// Why the helper could not do its work.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Problem {
    /// The file cannot be read as a PDF.
    Unreadable,
    /// The password is missing or wrong.
    Password,
    /// The request does not fit the document.
    Request,
    /// The new file cannot be written, for example because the disk is full.
    NotWritten,
    /// The new file does not hold what it should.
    NotValid,
}

/// A failure with its technical detail.
#[derive(Debug, thiserror::Error)]
#[error("{problem:?}: {detail}")]
pub(crate) struct Failure {
    problem: Problem,
    detail: String,
}

impl Failure {
    fn new(problem: Problem, detail: impl Into<String>) -> Self {
        let detail = detail.into();
        Self { problem, detail }
    }
}

/// Only the kind of an error of qpdf is kept, because its words can hold text of the document.
fn describe(error: &qpdf::QPdfError) -> String {
    format!("qpdf {:?}", error.error_code())
}

/// Reads one request, does the work and writes one answer.
///
/// # Errors
///
/// Fails only when the answer cannot be written.
pub fn serve(input: impl Read, mut output: impl Write) -> io::Result<()> {
    let answer = match serde_json::from_reader(io::BufReader::new(input)) {
        Ok(request) => work(&request),
        Err(error) => Err(Failure::new(Problem::Request, error.to_string())),
    };
    let answer =
        answer.unwrap_or_else(|Failure { problem, detail }| Answer::Failed { problem, detail });
    serde_json::to_writer(&mut output, &answer)?;
    output.flush()
}

fn work(request: &Request) -> Result<Answer, Failure> {
    if request.version != VERSION {
        return Err(Failure::new(Problem::Request, "another version"));
    }
    let pdf = open(&request.source, request.password.as_deref())?;
    match &request.work {
        Work::Read => Ok(Answer::Read(reading::read(&pdf)?)),
        Work::Write { target, changes } => {
            writing::apply(&pdf, &changes.operations)?;
            objects::add(&pdf, &changes.objects, &changes.pictures)?;
            let expected = content_of(&pdf, &changes.objects)?;
            pdf.writer()
                .minimum_pdf_version("1.5")
                .write(target)
                .map_err(|error| Failure::new(Problem::NotWritten, describe(&error)))?;
            // What counts is what another program will find in the file.
            let written = open(target, request.password.as_deref())
                .map_err(|failure| Failure::new(Problem::NotValid, failure.to_string()))?;
            if content_of(&written, &changes.objects)? != expected {
                return Err(Failure::new(Problem::NotValid, "the new file differs"));
            }
            Ok(Answer::Written)
        }
    }
}

fn open(path: &std::path::Path, password: Option<&str>) -> Result<QPdf, Failure> {
    match password {
        Some(password) => QPdf::read_encrypted(path, password),
        None => QPdf::read(path),
    }
    .map_err(|error| {
        let problem = match error.error_code() {
            QPdfErrorCode::InvalidPassword => Problem::Password,
            _ => Problem::Unreadable,
        };
        Failure::new(problem, describe(&error))
    })
}

/// What must be the same in a file that was written: its pages, its marks, and what is drawn on the
/// pages with new objects.
type Content = (u32, Reading, Vec<Vec<u8>>);

fn content_of(pdf: &QPdf, objects: &[Mark]) -> Result<Content, Failure> {
    let pages = pdf
        .get_num_pages()
        .map_err(|error| Failure::new(Problem::Unreadable, describe(&error)))?;
    let mut reading = reading::read(pdf)?;
    for mark in &mut reading.marks {
        // Objects get new numbers.
        mark.object = None;
    }
    let mut drawn = Vec::new();
    let mut last = 0;
    for object in objects {
        if object.page == last {
            continue;
        }
        last = object.page;
        let page = last.checked_sub(1).and_then(|index| pdf.get_page(index));
        let data = page.map(|page| page.get_page_content_data()).transpose();
        let data = data.map_err(|error| Failure::new(Problem::NotValid, describe(&error)))?;
        drawn.push(data.map(|data| data.to_vec()).unwrap_or_default());
    }
    Ok((pages, reading, drawn))
}
