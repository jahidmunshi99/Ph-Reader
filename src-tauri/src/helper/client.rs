//! Starts the helper and waits for its answer.

use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::mpsc;
use std::thread;
use std::time::Duration;

use super::creating::NewPage;
use super::marks::{Mark, Rect};
use super::properties::{Description, Font};
use super::protection::{Protection, Wanted};
use super::recognized::PageText;
use super::redaction::{Redaction, Removed, Words};
use super::signatures::Signatures;
use super::{
    Answer, Changes, Input, Output, Part, Picture, Problem, Reading, Request, VERSION, Work,
};
use crate::errors::AppError;

/// Name of the program, which is in the folder of the app.
const PROGRAM: &str = "ph-reader-helper";

/// The longest a task may take. Large files on slow disks need a while.
const LONGEST: Duration = Duration::from_secs(180);

/// Knows where the helper program is.
#[derive(Debug, Clone)]
pub struct Helper {
    program: PathBuf,
    longest: Duration,
}

impl Default for Helper {
    /// The program next to the running one.
    fn default() -> Self {
        let name = format!("{PROGRAM}{}", std::env::consts::EXE_SUFFIX);
        let program = std::env::current_exe()
            .ok()
            .and_then(|app| Some(app.parent()?.join(&name)))
            .unwrap_or_else(|| name.into());
        Self::at(program, LONGEST)
    }
}

impl Helper {
    /// Uses another program or patience, for tests.
    pub fn at(program: impl Into<PathBuf>, longest: Duration) -> Self {
        let program = program.into();
        Self { program, longest }
    }

    /// Lists the marks of a file.
    ///
    /// # Errors
    ///
    /// `PDF_NOT_EDITABLE` when the engine cannot read the file, `ENGINE_FAILED` when the helper is
    /// missing, crashed or took too long.
    pub fn read(&self, source: &Path, password: Option<String>) -> Result<Reading, AppError> {
        let input = input_at(source, password);
        match self.ask(Work::Read { input })? {
            Answer::Read(reading) => Ok(reading),
            answer => Err(unexpected(answer)),
        }
    }

    /// Writes a file with changes to `target`. The source is only read.
    ///
    /// # Errors
    ///
    /// As [`Helper::read`], and `FILE_NOT_SAVED` when `target` cannot be written or
    /// `OUTPUT_NOT_VALID` when it does not hold what it should.
    pub fn write(
        &self,
        source: &Path,
        password: Option<String>,
        changes: Changes,
        target: &Path,
    ) -> Result<(), AppError> {
        let work = Work::Write {
            input: input_at(source, password),
            target: target.to_owned(),
            changes,
            protection: None,
        };
        self.write_files(work)
    }

    /// Finds out how a file is protected. Gives nothing when the password does not fit.
    ///
    /// # Errors
    ///
    /// As [`Helper::read`].
    pub fn inspect(
        &self,
        source: &Path,
        password: Option<String>,
    ) -> Result<Option<Protection>, AppError> {
        let input = input_at(source, password);
        match self.ask(Work::Inspect { input })? {
            Answer::Protection(protection) => Ok(Some(protection)),
            Answer::Failed {
                problem: Problem::Password,
                ..
            } => Ok(None),
            answer => Err(unexpected(answer)),
        }
    }

    /// Checks the digital signatures of a file. Nothing is asked on the internet.
    ///
    /// # Errors
    ///
    /// As [`Helper::read`].
    pub fn signatures(
        &self,
        source: &Path,
        password: Option<String>,
    ) -> Result<Signatures, AppError> {
        let input = input_at(source, password);
        match self.ask(Work::Signatures { input })? {
            Answer::Signatures(signatures) => Ok(signatures),
            answer => Err(unexpected(answer)),
        }
    }

    /// Writes a file with changes and another protection to `target`. The source is only read.
    ///
    /// # Errors
    ///
    /// As [`Helper::write`], and `PDF_NOT_EDITABLE` when the password does not allow it.
    pub fn protect(
        &self,
        Part { input, changes }: Part,
        protection: Wanted,
        target: &Path,
    ) -> Result<(), AppError> {
        self.write_files(Work::Write {
            input,
            target: target.to_owned(),
            changes,
            protection: Some(protection),
        })
    }

    /// Writes new files with pages of documents, which are only read. When it fails, nothing of
    /// what is at the targets can be used.
    ///
    /// # Errors
    ///
    /// As [`Helper::write`].
    pub fn collect(
        &self,
        parts: Vec<Part>,
        outputs: Vec<Output>,
        keeps_bookmarks: bool,
    ) -> Result<(), AppError> {
        self.write_files(Work::Collect {
            parts,
            outputs,
            keeps_bookmarks,
        })
    }

    /// Finds how many pages each part can have when no part shall be larger than `limit` bytes. A
    /// page that is larger alone gets a part of its own.
    ///
    /// # Errors
    ///
    /// As [`Helper::read`].
    pub fn divide(&self, part: Part, limit: u64) -> Result<Vec<u32>, AppError> {
        match self.ask(Work::Divide { part, limit })? {
            Answer::Divided { lengths } => Ok(lengths),
            answer => Err(unexpected(answer)),
        }
    }

    /// Writes a file without some parts of its pages to `target`. The source is only read. When it
    /// gives pages instead, nothing was written and they have to be given as pictures.
    ///
    /// # Errors
    ///
    /// As [`Helper::write`].
    pub fn redact(
        &self,
        Part { input, changes }: Part,
        redaction: Redaction,
        target: &Path,
    ) -> Result<Result<Removed, Vec<u32>>, AppError> {
        let work = Work::Redact {
            input,
            target: target.to_owned(),
            changes,
            redaction,
        };
        match self.ask(work)? {
            Answer::Redacted(removed) => Ok(Ok(removed)),
            Answer::NeedsPictures { pages } => Ok(Err(pages)),
            answer => Err(unexpected(answer)),
        }
    }

    /// Writes a file with recognized text on its pages to `target`. The source is only read.
    ///
    /// # Errors
    ///
    /// As [`Helper::write`].
    pub fn recognize(
        &self,
        Part { input, changes }: Part,
        texts: Vec<PageText>,
        target: &Path,
    ) -> Result<(), AppError> {
        self.write_files(Work::Recognize {
            input,
            target: target.to_owned(),
            changes,
            texts,
        })
    }

    /// Writes a file that says something else about itself to `target`. The source is only read.
    ///
    /// # Errors
    ///
    /// As [`Helper::write`].
    pub fn describe(
        &self,
        Part { input, changes }: Part,
        description: Description,
        target: &Path,
    ) -> Result<(), AppError> {
        self.write_files(Work::Describe {
            input,
            target: target.to_owned(),
            changes,
            description,
        })
    }

    /// Finds out if words of a page can be replaced.
    ///
    /// # Errors
    ///
    /// As [`Helper::read`], and `INTERNAL` when the page is not there.
    pub fn find_words(
        &self,
        Part { input, changes }: Part,
        page: u32,
        area: Rect,
    ) -> Result<Words, AppError> {
        match self.ask(Work::FindWords {
            input,
            changes,
            page,
            area,
        })? {
            Answer::Words { words } => Ok(words),
            answer => Err(unexpected(answer)),
        }
    }

    /// Lists the fonts of a file.
    ///
    /// # Errors
    ///
    /// As [`Helper::read`].
    pub fn fonts(&self, source: &Path, password: Option<String>) -> Result<Vec<Font>, AppError> {
        let input = input_at(source, password);
        match self.ask(Work::Fonts { input })? {
            Answer::Fonts { fonts } => Ok(fonts),
            answer => Err(unexpected(answer)),
        }
    }

    /// Writes a file so that it takes less space to `target`. The source is only read.
    ///
    /// # Errors
    ///
    /// As [`Helper::write`].
    pub fn shrink(&self, Part { input, changes }: Part, target: &Path) -> Result<(), AppError> {
        self.write_files(Work::Shrink {
            input,
            target: target.to_owned(),
            changes,
        })
    }

    /// Writes a new document to `target`.
    ///
    /// # Errors
    ///
    /// As [`Helper::write`], and `INTERNAL` when something cannot be on a page.
    pub fn create(
        &self,
        pages: Vec<NewPage>,
        objects: Vec<Mark>,
        pictures: Vec<Picture>,
        target: &Path,
    ) -> Result<(), AppError> {
        self.write_files(Work::Create {
            target: target.to_owned(),
            pages,
            objects,
            pictures,
        })
    }

    fn write_files(&self, work: Work) -> Result<(), AppError> {
        match self.ask(work)? {
            Answer::Written => Ok(()),
            answer => Err(unexpected(answer)),
        }
    }

    fn ask(&self, work: Work) -> Result<Answer, AppError> {
        let request = Request {
            version: VERSION,
            work,
        };
        let request = serde_json::to_vec(&request).map_err(|error| failed(&error))?;
        let mut command = Command::new(&self.program);
        command
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null());
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x0800_0000;
            command.creation_flags(CREATE_NO_WINDOW);
        }
        let mut child = command.spawn().map_err(|error| failed(&error.kind()))?;
        let answer = self.wait(&mut child, request);
        // Nothing of it is needed any more, whether it is done or stuck.
        let _ = child.kill();
        let _ = child.wait();
        serde_json::from_slice(&answer?).map_err(|error| failed(&error))
    }

    /// Gives the request and reads until the helper closes its side.
    fn wait(&self, child: &mut Child, request: Vec<u8>) -> Result<Vec<u8>, AppError> {
        let (Some(mut input), Some(mut output)) = (child.stdin.take(), child.stdout.take()) else {
            return Err(failed(&"no pipes"));
        };
        // Both sides could wait for each other when one thread did this.
        thread::spawn(move || {
            // A helper that stops early is noticed by its missing answer.
            let _ = input.write_all(&request);
        });
        let (send, receive) = mpsc::channel();
        thread::spawn(move || {
            let mut answer = Vec::new();
            let result = output.read_to_end(&mut answer).map(|_| answer);
            let _ = send.send(result);
        });
        receive
            .recv_timeout(self.longest)
            .map_err(|_| failed(&"it took too long"))?
            .map_err(|error| failed(&error.kind()))
    }
}

fn input_at(source: &Path, password: Option<String>) -> Input {
    Input {
        path: source.to_owned(),
        password,
        ..Input::default()
    }
}

fn failed(detail: &impl ToString) -> AppError {
    AppError::EngineFailed(detail.to_string())
}

fn unexpected(answer: Answer) -> AppError {
    let Answer::Failed { problem, detail } = answer else {
        return failed(&"an answer to another question");
    };
    match problem {
        Problem::Unreadable | Problem::Password => AppError::PdfNotEditable(detail),
        Problem::Request => AppError::Internal(detail),
        Problem::NotWritten => AppError::FileNotSaved(detail),
        Problem::NotValid => AppError::OutputNotValid(detail),
    }
}
