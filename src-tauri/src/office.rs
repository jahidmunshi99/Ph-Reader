//! Converts office files to PDF with LibreOffice, a separate program that the person installed. It is
//! never part of PhReader. Every file is converted with settings of its own that switch off
//! macros and the internet, so the settings of the person are neither used nor changed.

use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, TryLockError};
use std::thread;
use std::time::{Duration, Instant};

use tauri::Url;
use tempfile::TempDir;

use crate::errors::AppError;

/// Endings of the files that can be converted. In step with nothing: only the file dialog uses them.
pub const ENDINGS: &[&str] = &[
    "doc", "docx", "odt", "rtf", "txt", "xls", "xlsx", "ods", "csv", "ppt", "pptx", "odp",
];

/// The longest a file may take. Large tables need a while, and the first start of LibreOffice too.
const LONGEST: Duration = Duration::from_secs(600);

/// How often it looks whether LibreOffice is done or the person has stopped it.
const PAUSE: Duration = Duration::from_millis(100);

/// Names of the program, the best one first. On Windows the one that ends with `.com` is made for
/// waiting until the work is done.
const PROGRAMS: &[&str] = if cfg!(windows) {
    &["soffice.com", "soffice.exe"]
} else {
    &["soffice", "libreoffice"]
};

/// Settings for every conversion: no macros, no links that are followed or updated, and nobody at
/// the other end of the internet, whatever the computer itself says about proxies.
pub const SETTINGS: &str = r#"<?xml version="1.0" encoding="UTF-8"?>
<oor:items xmlns:oor="http://openoffice.org/2001/registry" xmlns:xs="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="DisableMacrosExecution" oor:op="fuse"><value>true</value></prop></item>
<item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="MacroSecurityLevel" oor:op="fuse"><value>3</value></prop></item>
<item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="BlockUntrustedRefererLinks" oor:op="fuse"><value>true</value></prop></item>
<item oor:path="/org.openoffice.Office.Writer/Content/Update"><prop oor:name="Link" oor:op="fuse"><value>2</value></prop></item>
<item oor:path="/org.openoffice.Office.Calc/Content/Update"><prop oor:name="Link" oor:op="fuse"><value>2</value></prop></item>
<item oor:path="/org.openoffice.Inet/Settings"><prop oor:name="ooInetProxyType" oor:op="fuse"><value>2</value></prop></item>
<item oor:path="/org.openoffice.Inet/Settings"><prop oor:name="ooInetNoProxy" oor:op="fuse"><value></value></prop></item>
<item oor:path="/org.openoffice.Inet/Settings"><prop oor:name="ooInetHTTPProxyName" oor:op="fuse"><value>127.0.0.1</value></prop></item>
<item oor:path="/org.openoffice.Inet/Settings"><prop oor:name="ooInetHTTPProxyPort" oor:op="fuse"><value>9</value></prop></item>
<item oor:path="/org.openoffice.Inet/Settings"><prop oor:name="ooInetHTTPSProxyName" oor:op="fuse"><value>127.0.0.1</value></prop></item>
<item oor:path="/org.openoffice.Inet/Settings"><prop oor:name="ooInetHTTPSProxyPort" oor:op="fuse"><value>9</value></prop></item>
</oor:items>
"#;

/// Finds LibreOffice where its installers put it.
///
/// `chosen` is where the person said it is; it comes first when it is still there.
pub fn find(chosen: Option<&Path>) -> Option<PathBuf> {
    chosen
        .and_then(program_at)
        .or_else(|| usual_places().iter().find_map(|place| program_at(place)))
}

/// Finds the program from what the person chose: the program, its folder, or the app on a Mac.
/// Anything else is refused, so that no other program is ever started.
pub fn program_at(place: &Path) -> Option<PathBuf> {
    let is_program = |path: &Path| {
        let name = path.file_name().and_then(|name| name.to_str());
        name.is_some_and(|name| {
            PROGRAMS
                .iter()
                .any(|known| known.eq_ignore_ascii_case(name))
        }) && path.is_file()
    };
    if is_program(place) {
        // The other program beside it can be the better one.
        let folder = place.parent()?;
        return PROGRAMS
            .iter()
            .map(|name| folder.join(name))
            .find(|path| is_program(path));
    }
    ["", "program", "Contents/MacOS"]
        .iter()
        .flat_map(|folder| {
            PROGRAMS
                .iter()
                .map(move |name| Path::new(folder).join(name))
        })
        .map(|program| place.join(program))
        .find(|path| is_program(path))
}

#[cfg(windows)]
fn usual_places() -> Vec<PathBuf> {
    [
        "ProgramFiles",
        "ProgramW6432",
        "ProgramFiles(x86)",
        "LOCALAPPDATA",
    ]
    .iter()
    .filter_map(std::env::var_os)
    .flat_map(|folder| {
        let folder = PathBuf::from(folder);
        [
            folder.join("LibreOffice"),
            folder.join("Programs").join("LibreOffice"),
        ]
    })
    .collect()
}

#[cfg(target_os = "macos")]
fn usual_places() -> Vec<PathBuf> {
    let own = std::env::var_os("HOME").map(|home| Path::new(&home).join("Applications"));
    [Some(PathBuf::from("/Applications")), own]
        .into_iter()
        .flatten()
        .map(|folder| folder.join("LibreOffice.app"))
        .collect()
}

/// For the tests; PhReader is not made for Linux.
#[cfg(not(any(windows, target_os = "macos")))]
fn usual_places() -> Vec<PathBuf> {
    vec!["/usr/bin".into(), "/usr/lib/libreoffice".into()]
}

/// Runs LibreOffice, one file at a time.
#[derive(Debug, Default)]
pub struct Office {
    work: Mutex<()>,
    is_stopped: AtomicBool,
}

/// A PDF that LibreOffice made. It is deleted together with this.
#[derive(Debug)]
pub struct Converted {
    folder: TempDir,
}

impl Converted {
    /// Where the PDF is.
    pub fn path(&self) -> PathBuf {
        self.folder.path().join("new").join("document.pdf")
    }
}

impl Office {
    /// Makes a PDF from an office file, which is only read. Gives nothing when it was stopped.
    ///
    /// # Errors
    ///
    /// `OFFICE_FAILED` when LibreOffice cannot be started, cannot read the file or takes too long,
    /// `INTERNAL` while another file is converted, and as reading a file when it is gone.
    pub fn convert(&self, program: &Path, source: &Path) -> Result<Option<Converted>, AppError> {
        let _work = match self.work.try_lock() {
            Ok(work) => work,
            Err(TryLockError::Poisoned(work)) => work.into_inner(),
            Err(TryLockError::WouldBlock) => {
                return Err(AppError::Internal("another file is converted".into()));
            }
        };
        self.is_stopped.store(false, Ordering::Relaxed);
        let folder = tempfile::tempdir()?;
        // A copy with a plain name: no name can be read as an option, the file is not locked, and what
        // it links to beside it is not found.
        let ending = source.extension().and_then(|ending| ending.to_str());
        let copy = folder
            .path()
            .join(format!("document.{}", ending.unwrap_or_default()));
        fs::copy(source, &copy)?;
        let settings = folder.path().join("settings");
        fs::create_dir_all(settings.join("user"))?;
        fs::write(settings.join("user/registrymodifications.xcu"), SETTINGS)?;
        let settings =
            Url::from_directory_path(&settings).map_err(|()| failed(&"no place for settings"))?;

        let mut command = Command::new(program);
        command
            .arg(format!("-env:UserInstallation={settings}"))
            .args(["--headless", "--norestore", "--nolockcheck", "--nodefault"])
            .args(["--convert-to", "pdf", "--outdir"])
            .arg(folder.path().join("new"))
            .arg(&copy)
            .current_dir(folder.path())
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null());
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x0800_0000;
            command.creation_flags(CREATE_NO_WINDOW);
        }
        #[cfg(unix)]
        std::os::unix::process::CommandExt::process_group(&mut command, 0);
        let mut child = command.spawn().map_err(|error| failed(&error.kind()))?;
        let is_done = self.wait(&mut child);
        if !matches!(is_done, Ok(true)) {
            end(&mut child);
        }
        if !is_done? {
            return Ok(None);
        }
        let converted = Converted { folder };
        // Its answer is no help: it says that all is well also when it could not read the file.
        if fs::metadata(converted.path()).is_ok_and(|about| about.len() > 0) {
            Ok(Some(converted))
        } else {
            Err(failed(&"there is no PDF"))
        }
    }

    /// Stops the file that is being converted. Without one it does nothing.
    pub fn stop(&self) {
        self.is_stopped.store(true, Ordering::Relaxed);
    }

    /// Waits until LibreOffice is done. Gives false when the person stopped it.
    fn wait(&self, child: &mut Child) -> Result<bool, AppError> {
        let start = Instant::now();
        loop {
            let status = child.try_wait().map_err(|error| failed(&error.kind()))?;
            if status.is_some() {
                return Ok(true);
            }
            if self.is_stopped.load(Ordering::Relaxed) {
                return Ok(false);
            }
            if start.elapsed() > LONGEST {
                return Err(failed(&"it took too long"));
            }
            thread::sleep(PAUSE);
        }
    }
}

/// Ends LibreOffice with the programs that it started.
fn end(child: &mut Child) {
    #[cfg(windows)]
    let mut command = {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        let mut command = Command::new("taskkill");
        command
            .args(["/F", "/T", "/PID", &child.id().to_string()])
            .creation_flags(CREATE_NO_WINDOW);
        command
    };
    #[cfg(not(windows))]
    let mut command = {
        let mut command = Command::new("/bin/kill");
        command.args(["-KILL", "--", &format!("-{}", child.id())]);
        command
    };
    let done = command.stdout(Stdio::null()).stderr(Stdio::null()).status();
    if let Err(error) = done {
        log::warn!("LibreOffice was not ended with its programs: {error}");
    }
    let _ = child.kill();
    let _ = child.wait();
}

fn failed(detail: &impl ToString) -> AppError {
    AppError::OfficeFailed(detail.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn starts_only_libreoffice() {
        let folder = tempfile::tempdir().unwrap();
        let app = folder.path().join("LibreOffice.app");
        for place in ["LibreOffice.app/Contents/MacOS", "LibreOffice/program"] {
            let place = folder.path().join(place);
            fs::create_dir_all(&place).unwrap();
            fs::write(place.join(PROGRAMS[0]), "").unwrap();
        }
        let other = folder.path().join("calc.exe");
        fs::write(&other, "").unwrap();
        let inside = app.join("Contents/MacOS").join(PROGRAMS[0]);
        assert_eq!(program_at(&app), Some(inside.clone()));
        assert_eq!(program_at(&inside), Some(inside.clone()));
        assert!(program_at(&folder.path().join("LibreOffice")).is_some());
        assert_eq!(program_at(&other), None);
        assert_eq!(program_at(folder.path()), None);
        assert_eq!(find(Some(&app)), Some(inside));
    }

    #[test]
    fn says_when_the_program_does_not_start() {
        let folder = tempfile::tempdir().unwrap();
        let source = folder.path().join("a.txt");
        fs::write(&source, "a").unwrap();
        let error = Office::default().convert(&folder.path().join("soffice"), &source);
        assert_eq!(error.unwrap_err().code(), "OFFICE_FAILED");
    }
}
