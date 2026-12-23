//! Work on PDF files in a program of its own. The app starts `ph-reader-helper` for every task, sends
//! one [`Request`] as JSON and gets one [`Answer`]. A crash or an endless loop in the PDF engine then
//! costs only that task.
//!
//! The engine here is qpdf. It keeps everything in a file that Ph Reader does not know.

mod appearance;
mod client;
pub mod marks;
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
        /// The changes, in order.
        operations: Vec<Operation>,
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
        Work::Write { target, operations } => {
            writing::apply(&pdf, operations)?;
            let expected = content_of(&pdf)?;
            pdf.writer()
                .minimum_pdf_version("1.5")
                .write(target)
                .map_err(|error| Failure::new(Problem::NotWritten, describe(&error)))?;
            // What counts is what another program will find in the file.
            let written = open(target, request.password.as_deref())
                .map_err(|failure| Failure::new(Problem::NotValid, failure.to_string()))?;
            if content_of(&written)? != expected {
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

/// Gives what must be the same in a file that was written: its pages and marks.
fn content_of(pdf: &QPdf) -> Result<(u32, Reading), Failure> {
    let pages = pdf
        .get_num_pages()
        .map_err(|error| Failure::new(Problem::Unreadable, describe(&error)))?;
    let mut reading = reading::read(pdf)?;
    for mark in &mut reading.marks {
        // Objects get new numbers.
        mark.object = None;
    }
    Ok((pages, reading))
}
