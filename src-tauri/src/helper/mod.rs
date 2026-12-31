//! Work on PDF files in a program of its own. The app starts `ph-reader-helper` for every task, sends
//! one [`Request`] as JSON and gets one [`Answer`]. A crash or an endless loop in the PDF engine then
//! costs only that task.
//!
//! The engine here is qpdf. It keeps everything in a file that PhReader does not know.

mod appearance;
mod client;
mod collecting;
mod copying;
pub mod creating;
mod fields;
pub mod forms;
pub mod marks;
mod objects;
mod outline;
pub mod pages;
pub mod properties;
pub mod protection;
mod reading;
pub mod recognized;
pub mod redaction;
pub mod signatures;
mod sizes;
pub mod stamps;
mod writing;

use std::io::{self, Read, Write};
use std::path::{Path, PathBuf};

use qpdf::{ObjectStreamMode, QPdf, QPdfErrorCode, QPdfWriter, StreamDecodeLevel};
use serde::{Deserialize, Serialize};

pub use client::Helper;
use creating::NewPage;
use forms::Filled;
use marks::{Mark, Operation, Rect};
use pages::{Added, Placed};
use properties::{Description, Font};
use protection::{Protection, Wanted};
use recognized::PageText;
use redaction::{Outcome, Redaction, Removed, Words};
use signatures::Signatures;
use stamps::{Stamp, Stored};

/// Version of the request and the answer. The app and the helper are always installed together, so
/// another version means a broken installation.
pub const VERSION: u32 = 11;

/// A task for the helper.
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Request {
    /// Must be [`VERSION`].
    pub version: u32,
    /// What to do.
    pub work: Work,
}

/// A PDF to read. It is never changed.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Input {
    /// Its number in the app, which knows where it is. The helper does not need it.
    #[serde(default)]
    pub document: u32,
    /// Where it is. The interface cannot choose that: the app always writes it.
    #[serde(default)]
    pub path: PathBuf,
    /// Its password, when it has one.
    pub password: Option<String>,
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
    /// Other files that pages come from.
    #[serde(default)]
    pub files: Vec<Input>,
    /// The pages that were added. They have the numbers after the last page of the file, and keep
    /// them wherever they are; marks and objects use these numbers too.
    #[serde(default)]
    pub added: Vec<Added>,
    /// The pages of the new version in their order, when it is another one.
    #[serde(default)]
    pub order: Option<Vec<Placed>>,
    /// The headers, page numbers and watermarks that are different, one for each kind.
    #[serde(default)]
    pub stamps: Vec<Stamp>,
    /// The fields of forms that were filled in.
    #[serde(default)]
    pub fields: Vec<Filled>,
}

/// A document that gives pages to new files, with its changes.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Part {
    /// The document.
    #[serde(flatten)]
    pub input: Input,
    /// What is different in it.
    pub changes: Changes,
}

/// Pages that go into a new file one after the other.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Take {
    /// Which of the parts.
    pub part: usize,
    /// Its pages as they are after the changes, from 1.
    pub pages: Vec<u32>,
    /// Words of a bookmark that leads to the first of them.
    pub title: Option<String>,
}

/// A new file.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Output {
    /// Where to write. What is there is replaced.
    pub target: PathBuf,
    /// Its pages.
    pub takes: Vec<Take>,
}

/// What the helper can do.
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", tag = "type")]
pub enum Work {
    /// Lists the marks and comments.
    Read {
        /// The document.
        input: Input,
    },
    /// Writes a changed version of a document and checks it.
    Write {
        /// The document.
        input: Input,
        /// Where to write. What is there is replaced.
        target: PathBuf,
        /// What is different.
        changes: Changes,
        /// How it is protected. Without this it stays as the document is.
        #[serde(default)]
        protection: Option<Wanted>,
    },
    /// Writes a changed version of a document without some parts of its pages and checks it.
    Redact {
        /// The document.
        input: Input,
        /// Where to write. What is there is replaced.
        target: PathBuf,
        /// What else is different.
        changes: Changes,
        /// What is taken out.
        redaction: Redaction,
    },
    /// Writes a changed version of a document with recognized text on its pages and checks it.
    Recognize {
        /// The document.
        input: Input,
        /// Where to write. What is there is replaced.
        target: PathBuf,
        /// What else is different.
        changes: Changes,
        /// The text.
        texts: Vec<PageText>,
    },
    /// Writes a changed version of a document that says something else about itself and checks it.
    Describe {
        /// The document.
        input: Input,
        /// Where to write. What is there is replaced.
        target: PathBuf,
        /// What else is different.
        changes: Changes,
        /// What it says.
        description: Description,
    },
    /// Finds out if words of a page can be replaced.
    FindWords {
        /// The document.
        input: Input,
        /// What is different. Only the pages that were added count.
        changes: Changes,
        /// The page, as in [`Mark::page`].
        page: u32,
        /// Where they are, as in [`marks::Replaced::area`].
        area: Rect,
    },
    /// Lists the fonts.
    Fonts {
        /// The document.
        input: Input,
    },
    /// Writes a changed version of a document so that it takes less space, and checks it. Nothing on
    /// its pages becomes less exact.
    Shrink {
        /// The document.
        input: Input,
        /// Where to write. What is there is replaced.
        target: PathBuf,
        /// What is different.
        changes: Changes,
    },
    /// Writes a new document and checks it.
    Create {
        /// Where to write. What is there is replaced.
        target: PathBuf,
        /// Its pages.
        pages: Vec<NewPage>,
        /// What is on them.
        objects: Vec<Mark>,
        /// The pictures of the objects.
        pictures: Vec<Picture>,
    },
    /// Finds out how a document is protected.
    Inspect {
        /// The document.
        input: Input,
    },
    /// Checks the digital signatures.
    Signatures {
        /// The document.
        input: Input,
    },
    /// Writes new files with pages of documents and checks them.
    Collect {
        /// The documents.
        parts: Vec<Part>,
        /// The new files.
        outputs: Vec<Output>,
        /// Whether bookmarks that lead to their pages come along.
        keeps_bookmarks: bool,
    },
    /// Finds where to split a document so that no part is larger than a limit.
    Divide {
        /// The document.
        part: Part,
        /// The limit in bytes.
        limit: u64,
    },
}

/// The answer of the helper.
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", tag = "type")]
pub enum Answer {
    /// For [`Work::Read`].
    Read(Reading),
    /// The new files are complete and were read again without a difference.
    Written,
    /// For [`Work::Redact`]. The new file is complete, and nothing was found in the areas.
    Redacted(Removed),
    /// For [`Work::Redact`]. Nothing was written, because these pages can only be cleaned as pictures.
    NeedsPictures {
        /// The pages of the new version, from 1.
        pages: Vec<u32>,
    },
    /// For [`Work::Inspect`].
    Protection(Protection),
    /// For [`Work::FindWords`].
    Words {
        /// What is there.
        words: Words,
    },
    /// For [`Work::Fonts`].
    Fonts {
        /// The fonts by their names.
        fonts: Vec<Font>,
    },
    /// For [`Work::Signatures`].
    Signatures(Signatures),
    /// For [`Work::Divide`].
    Divided {
        /// How many pages each part has.
        lengths: Vec<u32>,
    },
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
    /// The headers, page numbers and watermarks that PhReader added and can change.
    pub stamps: Vec<Stored>,
    /// The pages of which only a part is shown.
    pub wider: Vec<Wider>,
    /// Whether a digital signature is in the file, which any change makes invalid.
    pub is_signed: bool,
    /// What the author calls fields whose places on the pages do not say it themselves.
    pub labels: Vec<Label>,
}

/// Words for a field.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Label {
    /// Name of the object of its place on a page, as in [`Mark::object`].
    pub object: String,
    /// The words.
    pub text: String,
}

/// A page that is larger than what is shown of it.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Wider {
    /// The page, from 1.
    pub page: u32,
    /// Its whole space, in its own units.
    pub rect: Rect,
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
    match &request.work {
        Work::Read { input } => Ok(Answer::Read(reading::read(&open(input)?)?)),
        Work::Write {
            input,
            target,
            changes,
            protection,
        } => {
            let (pdf, looks) = prepare(input, changes)?;
            // Pages in another order are compared by their looks, which hold the objects.
            let objects = if looks.is_none() {
                &changes.objects[..]
            } else {
                &[]
            };
            let expected = content_of(&pdf, objects)?;
            let mut writer = pdf.writer();
            writer.minimum_pdf_version("1.5");
            let mut password = input.password.clone();
            if let Some(wanted) = protection {
                protection::apply(&pdf, input, wanted, &mut writer)?;
                password.clone_from(&wanted.password);
            }
            write(&writer, target)?;
            // What counts is what another program will find in the file.
            let written = reopen(target, password.clone())?;
            if let Some(wanted) = protection {
                let output = Input {
                    path: target.clone(),
                    password,
                    ..Input::default()
                };
                protection::check(&written, &output, wanted)?;
            }
            if content_of(&written, objects)? != expected {
                return Err(Failure::new(Problem::NotValid, "the new file differs"));
            }
            if let Some(looks) = looks {
                pages::check(&written, &looks)?;
            }
            Ok(Answer::Written)
        }
        Work::Redact {
            input,
            target,
            changes,
            redaction,
        } => redact(input, target, changes, redaction),
        Work::Recognize {
            input,
            target,
            changes,
            texts,
        } => {
            let (pdf, _) = prepare(input, changes)?;
            recognized::add(&pdf, texts)?;
            write_same(&pdf, target, input.password.clone(), false)?;
            Ok(Answer::Written)
        }
        Work::Describe {
            input,
            target,
            changes,
            description,
        } => {
            let (pdf, _) = prepare(input, changes)?;
            properties::describe(&pdf, description)?;
            let written = write_same(&pdf, target, input.password.clone(), false)?;
            properties::check(&written, description)?;
            Ok(Answer::Written)
        }
        Work::FindWords {
            input,
            changes,
            page,
            area,
        } => {
            let pdf = open(input)?;
            pages::add(&pdf, input, changes)?;
            let page = page.checked_sub(1).and_then(|at| pdf.get_page(at));
            let page = page.ok_or_else(|| writing::wrong("the page is not in the file"))?;
            let words = redaction::find(&pdf, &page, *area)?;
            Ok(Answer::Words { words })
        }
        Work::Fonts { input } => {
            let fonts = properties::fonts(&open(input)?)?;
            Ok(Answer::Fonts { fonts })
        }
        Work::Shrink {
            input,
            target,
            changes,
        } => {
            let (pdf, _) = prepare(input, changes)?;
            write_same(&pdf, target, input.password.clone(), true)?;
            Ok(Answer::Written)
        }
        Work::Create {
            target,
            pages,
            objects,
            pictures,
        } => {
            let pdf = creating::make(pages, objects, pictures)?;
            write_same(&pdf, target, None, true)?;
            Ok(Answer::Written)
        }
        Work::Collect {
            parts,
            outputs,
            keeps_bookmarks,
        } => {
            collecting::collect(parts, outputs, *keeps_bookmarks)?;
            Ok(Answer::Written)
        }
        Work::Inspect { input } => {
            let protection = protection::read(&open(input)?, input)?;
            Ok(Answer::Protection(protection))
        }
        Work::Signatures { input } => Ok(Answer::Signatures(signatures::read(input)?)),
        Work::Divide { part, limit } => {
            let (pdf, _) = prepare(&part.input, &part.changes)?;
            let lengths = sizes::divide(&pdf, *limit)?;
            Ok(Answer::Divided { lengths })
        }
    }
}

fn redact(
    input: &Input,
    target: &Path,
    changes: &Changes,
    redaction: &Redaction,
) -> Result<Answer, Failure> {
    let (pdf, _) = prepare(input, changes)?;
    // The content is taken apart, so these are ordinary parts of the pages from now on. What was said
    // about them could also repeat words that are taken out.
    stamps::settle(&pdf)?;
    let removed = match redaction::apply(&pdf, redaction, &changes.pictures)? {
        Outcome::Done(removed) => removed,
        Outcome::NeedsPictures(pages) => return Ok(Answer::NeedsPictures { pages }),
    };
    let written = write_same(&pdf, target, input.password.clone(), false)?;
    redaction::check(&written, redaction)?;
    Ok(Answer::Redacted(removed))
}

/// Writes a file, protected as before, and fails when it differs from what was in memory. Gives it as
/// it was read again. With `is_small` everything is packed that is not yet.
fn write_same(
    pdf: &QPdf,
    target: &Path,
    password: Option<String>,
    is_small: bool,
) -> Result<QPdf, Failure> {
    let expected = content_of(pdf, &[])?;
    let looks = pages::looks(pdf)?;
    let mut writer = pdf.writer();
    writer.minimum_pdf_version("1.5");
    if is_small {
        // Photos stay as they are: the level leaves out every way of packing that loses something.
        writer
            .object_stream_mode(ObjectStreamMode::Generate)
            .compress_streams(true)
            .stream_decode_level(StreamDecodeLevel::Generalized);
    }
    write(&writer, target)?;
    let written = reopen(target, password)?;
    if content_of(&written, &[])? != expected {
        return Err(Failure::new(Problem::NotValid, "the new file differs"));
    }
    pages::check(&written, &looks)?;
    Ok(written)
}

/// Opens a document and changes it in memory. When its pages have another order or something was put
/// on all of them, it also gives how each page must look then.
fn prepare(input: &Input, changes: &Changes) -> Result<(QPdf, Option<Vec<pages::Look>>), Failure> {
    let pdf = open(input)?;
    forms::fill(&pdf, &changes.fields)?;
    pages::add(&pdf, input, changes)?;
    writing::apply(&pdf, &changes.operations)?;
    objects::add(&pdf, &changes.objects, &changes.pictures)?;
    for stamp in &changes.stamps {
        stamps::apply(&pdf, stamp, &changes.pictures)?;
    }
    let looks = match &changes.order {
        Some(order) => Some(pages::arrange(&pdf, order)?),
        None if !changes.stamps.is_empty() => Some(pages::looks(&pdf)?),
        None => None,
    };
    Ok((pdf, looks))
}

fn write(writer: &QPdfWriter, target: &Path) -> Result<(), Failure> {
    writer
        .write(target)
        .map_err(|error| Failure::new(Problem::NotWritten, describe(&error)))
}

fn reopen(target: &Path, password: Option<String>) -> Result<QPdf, Failure> {
    let input = Input {
        path: target.to_owned(),
        password,
        ..Input::default()
    };
    open(&input).map_err(|failure| Failure::new(Problem::NotValid, failure.to_string()))
}

fn open(input: &Input) -> Result<QPdf, Failure> {
    match &input.password {
        Some(password) => QPdf::read_encrypted(&input.path, password),
        None => QPdf::read(&input.path),
    }
    .map_err(|error| {
        let problem = match error.error_code() {
            QPdfErrorCode::InvalidPassword => Problem::Password,
            _ => Problem::Unreadable,
        };
        Failure::new(problem, describe(&error))
    })
}

/// What must be the same in a file that was written: its pages, its marks, what is drawn on the pages
/// with new objects, and what the fields hold.
type Content = (u32, Reading, Vec<Vec<u8>>, Vec<(String, String)>);

fn content_of(pdf: &QPdf, objects: &[Mark]) -> Result<Content, Failure> {
    let pages = pdf
        .get_num_pages()
        .map_err(|error| Failure::new(Problem::Unreadable, describe(&error)))?;
    let mut reading = reading::read(pdf)?;
    for mark in &mut reading.marks {
        // Objects get new numbers.
        mark.object = None;
    }
    reading.labels.clear();
    for stamp in &mut reading.stamps {
        stamp.layer = None;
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
        // Without content qpdf gives no address, which must not be read.
        let data = data.filter(|data| !data.is_empty());
        drawn.push(data.map(|data| data.to_vec()).unwrap_or_default());
    }
    Ok((pages, reading, drawn, forms::values(pdf)))
}
