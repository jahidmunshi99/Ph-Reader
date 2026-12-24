//! Recognizes the text on pictures of pages with Tesseract, a program beside the app. It gets one
//! picture and gives the words with their places. Everything happens on this computer: the program
//! has no part that could use the network, and the picture goes to it without a file on the disk.

mod lines;
mod picture;

use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::mpsc;
use std::thread;
use std::time::Duration;

use serde::{Deserialize, Serialize};

pub use lines::{Line, Word};
pub use picture::Picture;

use crate::errors::AppError;

/// Name of the program, which is in the folder of the app.
const PROGRAM: &str = "tesseract";
/// The folder with the language data, in that for the resources of the app.
const DATA: &str = "tessdata";
/// The longest that one page may take. A dense page on an old computer needs most of a minute.
const LONGEST: Duration = Duration::from_secs(180);

/// A language that the app brings along.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Language {
    /// Also good for numbers and signs.
    English,
    /// With its digits.
    Bengali,
}

/// How large and slow the language data is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Data {
    /// The small one, where it is good enough. For Bengali it is not: it lost whole lines.
    Fast,
    /// The most exact one.
    Best,
}

impl Language {
    /// The file of its data without the ending, from the folder of all data.
    fn file(self, data: Data) -> &'static str {
        match (self, data) {
            (Self::English, Data::Fast) => "fast/eng",
            (Self::English, Data::Best) => "best/eng",
            (Self::Bengali, _) => "best/ben",
        }
    }
}

/// Knows where the program and the language data are.
#[derive(Debug, Clone)]
pub struct Recognizer {
    program: PathBuf,
    data: PathBuf,
    longest: Duration,
}

impl Recognizer {
    /// The program next to the running one, with the data in the folder for resources.
    pub fn new(resources: &Path) -> Self {
        let name = format!("{PROGRAM}{}", std::env::consts::EXE_SUFFIX);
        let program = std::env::current_exe()
            .ok()
            .and_then(|app| Some(app.parent()?.join(&name)))
            .unwrap_or_else(|| name.into());
        Self::at(program, resources.join(DATA), LONGEST)
    }

    /// Uses another program, data or patience, for tests.
    pub fn at(program: impl Into<PathBuf>, data: impl Into<PathBuf>, longest: Duration) -> Self {
        let (program, data) = (program.into(), data.into());
        Self {
            program,
            data,
            longest,
        }
    }

    /// Waits another time for each page, for tests.
    pub fn with_patience(self, longest: Duration) -> Self {
        Self { longest, ..self }
    }

    /// Finds the lines of text on a picture, in the order in which they are read. A picture without
    /// text gives none.
    ///
    /// # Errors
    ///
    /// `ENGINE_FAILED` when the program is missing, crashed or took too long.
    pub fn recognize(
        &self,
        picture: &Picture,
        languages: &[Language],
        data: Data,
    ) -> Result<Vec<Line>, AppError> {
        let names: Vec<_> = languages.iter().map(|it| it.file(data)).collect();
        if names.is_empty() {
            return Err(AppError::Internal("no language".into()));
        }
        let mut command = Command::new(&self.program);
        command
            // The names of the files stay plain that way, wherever the app is: on Windows the
            // program cannot open every path.
            .current_dir(plain(&self.data))
            .args(["stdin", "stdout", "--tessdata-dir", ".", "-l"])
            .arg(names.join("+"))
            .args(["--dpi", &picture.dpi().to_string()])
            .args(["-c", "tessedit_create_tsv=1"])
            .env_remove("TESSDATA_PREFIX")
            // Pages run beside each other already.
            .env("OMP_THREAD_LIMIT", "1")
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
        let answer = self.wait(&mut child, picture.cleaned());
        if answer.is_err() {
            let _ = child.kill();
        }
        // It has closed its output, so it is about to end.
        let status = child.wait().map_err(|error| failed(&error.kind()))?;
        let answer = answer?;
        if !status.success() {
            return Err(failed(&status));
        }
        let text = String::from_utf8(answer).map_err(|_| failed(&"the answer is not text"))?;
        lines::read(&text).ok_or_else(|| failed(&"the answer is not a table"))
    }

    /// Gives the picture and reads until the program closes its side.
    fn wait(&self, child: &mut Child, picture: Vec<u8>) -> Result<Vec<u8>, AppError> {
        let (Some(mut input), Some(mut output)) = (child.stdin.take(), child.stdout.take()) else {
            return Err(failed(&"no pipes"));
        };
        thread::spawn(move || {
            // One that stops early is noticed by its end.
            let _ = input.write_all(&picture);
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

/// Takes the mark for long paths away, which the C library of Windows does not know.
fn plain(path: &Path) -> PathBuf {
    match path.to_str().and_then(|path| path.strip_prefix(r"\\?\")) {
        Some(short) if !short.starts_with("UNC") => short.into(),
        _ => path.to_owned(),
    }
}

fn failed(detail: &impl ToString) -> AppError {
    AppError::EngineFailed(format!("text recognition: {}", detail.to_string()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn takes_the_mark_of_long_paths_away() {
        assert_eq!(
            plain(Path::new(r"\\?\C:\App\data")),
            Path::new(r"C:\App\data")
        );
        assert_eq!(plain(Path::new(r"\\?\UNC\a\b")), Path::new(r"\\?\UNC\a\b"));
        assert_eq!(plain(Path::new("/app/data")), Path::new("/app/data"));
    }

    #[test]
    fn says_when_the_program_is_missing() {
        let folder = tempfile::tempdir().unwrap();
        let recognizer = Recognizer::at("/no/such/program", folder.path(), LONGEST);
        let picture = Picture::new(1, 1, 300, vec![255]).unwrap();
        let error = recognizer.recognize(&picture, &[Language::English], Data::Fast);
        assert_eq!(error.unwrap_err().code(), "ENGINE_FAILED");
    }
}
