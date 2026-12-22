//! The log: one text file on this computer that is never sent anywhere. It has times, versions and
//! error messages, no document text, and the user's folder is written as `~`.

use std::fs::{self, File, OpenOptions};
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::sync::{Mutex, PoisonError};

use log::{LevelFilter, Log, Metadata, Record};
use time::OffsetDateTime;
use time::format_description::well_known::Rfc3339;

/// Name of the file in the system's log folder.
pub const FILE_NAME: &str = "ph-reader.log";

/// The file before this one. Together they are never larger than twice [`LARGEST`].
const OLD_FILE_NAME: &str = "ph-reader.old.log";

/// When the file is this large, a new one starts.
const LARGEST: u64 = 512 * 1024;

/// Starts writing the log to `folder`, also for panics. Call it once.
///
/// # Errors
///
/// Fails when the file cannot be made or a log was already started.
pub fn start(folder: &Path, home: Option<PathBuf>) -> io::Result<()> {
    let log = FileLog::open(folder, home)?;
    log::set_boxed_logger(Box::new(log)).map_err(io::Error::other)?;
    log::set_max_level(LevelFilter::Info);
    let before = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |panic| {
        log::error!("Panic: {panic}");
        before(panic);
    }));
    Ok(())
}

struct FileLog {
    folder: PathBuf,
    home: Option<String>,
    file: Mutex<File>,
}

impl FileLog {
    fn open(folder: &Path, home: Option<PathBuf>) -> io::Result<Self> {
        fs::create_dir_all(folder)?;
        Ok(Self {
            file: Mutex::new(open_file(folder)?),
            folder: folder.to_owned(),
            home: home
                .map(|path| path.display().to_string())
                .filter(|path| path.len() > 1),
        })
    }

    fn write(&self, record: &Record) -> io::Result<()> {
        let time = OffsetDateTime::now_utc()
            .format(&Rfc3339)
            .map_err(io::Error::other)?;
        let mut text = record.args().to_string();
        if let Some(home) = &self.home {
            text = text.replace(home, "~");
        }
        // One problem is one line, so a text cannot pretend to be another entry.
        let text = text.replace(['\r', '\n'], " ⏎ ");
        let mut file = self.file.lock().unwrap_or_else(PoisonError::into_inner);
        if file.metadata()?.len() > LARGEST {
            fs::rename(self.folder.join(FILE_NAME), self.folder.join(OLD_FILE_NAME))?;
            *file = open_file(&self.folder)?;
        }
        writeln!(
            file,
            "{time} {} {}: {text}",
            record.level(),
            record.target()
        )
    }
}

impl Log for FileLog {
    fn enabled(&self, metadata: &Metadata) -> bool {
        metadata.level() <= LevelFilter::Info
    }

    fn log(&self, record: &Record) {
        // Other libraries are only written when something is wrong with them.
        let is_ours = record.target().starts_with("ph_reader") || record.target() == "interface";
        if !self.enabled(record.metadata()) || !(is_ours || record.level() <= LevelFilter::Warn) {
            return;
        }
        if let Err(error) = self.write(record) {
            eprintln!("The log cannot be written: {error}");
        }
    }

    fn flush(&self) {}
}

fn open_file(folder: &Path) -> io::Result<File> {
    OpenOptions::new()
        .create(true)
        .append(true)
        .open(folder.join(FILE_NAME))
}

#[cfg(test)]
mod tests {
    use log::Level;

    use super::*;

    fn write(log: &FileLog, target: &str, level: Level, text: &str) {
        log.log(
            &Record::builder()
                .target(target)
                .level(level)
                .args(format_args!("{text}"))
                .build(),
        );
    }

    #[test]
    fn writes_one_line_without_the_users_folder() {
        let folder = tempfile::tempdir().unwrap();
        let log = FileLog::open(folder.path(), Some("/Users/someone".into())).unwrap();
        write(
            &log,
            "interface",
            Level::Error,
            "no /Users/someone/a.db\nfake entry",
        );
        write(&log, "tao", Level::Info, "not ours");
        let text = fs::read_to_string(folder.path().join(FILE_NAME)).unwrap();
        assert_eq!(text.lines().count(), 1);
        assert!(text.ends_with("Z ERROR interface: no ~/a.db ⏎ fake entry\n"));
    }

    #[test]
    fn starts_a_new_file_when_it_is_large() {
        let folder = tempfile::tempdir().unwrap();
        fs::write(
            folder.path().join(FILE_NAME),
            vec![b'x'; LARGEST as usize + 1],
        )
        .unwrap();
        let log = FileLog::open(folder.path(), None).unwrap();
        write(&log, "ph_reader_lib", Level::Info, "first");
        write(&log, "ph_reader_lib", Level::Info, "second");
        let text = fs::read_to_string(folder.path().join(FILE_NAME)).unwrap();
        assert_eq!(text.lines().count(), 2);
        assert!(folder.path().join(OLD_FILE_NAME).exists());
    }
}
