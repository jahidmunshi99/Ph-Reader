//! The SQLite file with the settings and the recent files. The app must always start: a damaged file is put aside and a
//! new one is made, and a file that cannot be used is replaced by a database in memory. What
//! happened is returned as a [`StartNotice`], so that the interface can say it.

pub mod recent;
pub mod settings;

use std::fs;
use std::path::{Path, PathBuf};
use std::time::Duration;

use rusqlite::{Connection, ErrorCode, OpenFlags};
use rusqlite_migration::{M, MigrationDefinitionError, Migrations};
use serde::Serialize;
use time::OffsetDateTime;
use time::macros::format_description;

/// Name of the file in the app's data folder.
pub const FILE_NAME: &str = "ph-reader.db";

/// Every change of the tables, oldest first. Never edit one that was released; add a new one.
const MIGRATIONS: &[M<'static>] = &[
    M::up(include_str!("../../migrations/0001_app_settings.sql")),
    M::up(include_str!("../../migrations/0002_recent_files.sql")),
    M::up(include_str!("../../migrations/0003_starred_files.sql")),
    M::up(include_str!("../../migrations/0004_last_page.sql")),
];

/// Something the user should know about the database when the app starts.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum StartNotice {
    /// The file was damaged. It was renamed and a new one was made.
    DatabaseReplaced,
    /// A newer version of the app made the file. It was not touched; changes last until closing.
    DatabaseNewer,
    /// The file cannot be opened or written. Changes last until closing.
    DatabaseUnavailable,
}

/// A database that is ready to use.
#[derive(Debug)]
pub struct Database {
    /// The connection, with the newest tables.
    pub connection: Connection,
    /// What went wrong on the way, if anything did.
    pub notice: Option<StartNotice>,
}

/// Why a file could not be used.
#[derive(Debug, thiserror::Error)]
enum OpenError {
    #[error("damaged: {0}")]
    Damaged(String),
    #[error("made by a newer version")]
    Newer,
    #[error("unavailable: {0}")]
    Unavailable(String),
}

impl From<rusqlite::Error> for OpenError {
    fn from(error: rusqlite::Error) -> Self {
        match error.sqlite_error_code() {
            Some(ErrorCode::DatabaseCorrupt | ErrorCode::NotADatabase) => {
                Self::Damaged(error.to_string())
            }
            _ => Self::Unavailable(error.to_string()),
        }
    }
}

impl From<rusqlite_migration::Error> for OpenError {
    fn from(error: rusqlite_migration::Error) -> Self {
        match error {
            rusqlite_migration::Error::MigrationDefinition(
                MigrationDefinitionError::DatabaseTooFarAhead,
            ) => Self::Newer,
            rusqlite_migration::Error::RusqliteError { err, .. } => err.into(),
            other => Self::Unavailable(other.to_string()),
        }
    }
}

/// Opens the database in `folder` and brings its tables up to date.
///
/// Side effects: makes the folder and the file when they are missing, and renames a damaged file to
/// `ph-reader.db.damaged-<time>`.
///
/// # Errors
///
/// Fails only when SQLite cannot even make a database in memory.
pub fn open(folder: &Path) -> rusqlite::Result<Database> {
    open_with(folder, MIGRATIONS)
}

fn open_with(folder: &Path, migrations: &[M]) -> rusqlite::Result<Database> {
    let path = folder.join(FILE_NAME);
    let first = fs::create_dir_all(folder)
        .map_err(|error| OpenError::Unavailable(error.to_string()))
        .and_then(|()| open_file(&path, migrations));
    let (result, notice) = match first {
        Err(OpenError::Damaged(reason)) => {
            log::error!("The database is damaged and will be replaced: {reason}");
            let second = put_aside(&path)
                .map_err(|error| OpenError::Unavailable(error.to_string()))
                .and_then(|()| open_file(&path, migrations));
            (second, Some(StartNotice::DatabaseReplaced))
        }
        other => (other, None),
    };
    let notice = match result {
        Ok(connection) => return Ok(Database { connection, notice }),
        Err(OpenError::Newer) => StartNotice::DatabaseNewer,
        Err(error) => {
            log::error!("The database cannot be used: {error}");
            StartNotice::DatabaseUnavailable
        }
    };
    let mut connection = Connection::open_in_memory()?;
    if let Err(error) = Migrations::from_slice(migrations).to_latest(&mut connection) {
        log::error!("The tables cannot be made in memory: {error}");
    }
    Ok(Database {
        connection,
        notice: Some(notice),
    })
}

fn open_file(path: &Path, migrations: &[M]) -> Result<Connection, OpenError> {
    let mut connection = Connection::open_with_flags(
        path,
        OpenFlags::SQLITE_OPEN_READ_WRITE
            | OpenFlags::SQLITE_OPEN_CREATE
            | OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )?;
    connection.busy_timeout(Duration::from_secs(2))?;
    let check: String = connection.query_row("PRAGMA quick_check(1)", [], |row| row.get(0))?;
    if check != "ok" {
        return Err(OpenError::Damaged(check));
    }
    connection.pragma_update(None, "foreign_keys", true)?;
    let migrations = Migrations::from_slice(migrations);
    if migrations.to_latest(&mut connection).is_err() {
        // Another copy of the app may have made the tables since the version was read. The second
        // try reads it again; a real problem fails again.
        migrations.to_latest(&mut connection)?;
    }
    if connection.is_readonly(rusqlite::MAIN_DB)? {
        return Err(OpenError::Unavailable("the file is read-only".into()));
    }
    Ok(connection)
}

/// Renames the file and its journal, so that nothing is lost and a new file can be made.
fn put_aside(path: &Path) -> std::io::Result<()> {
    let time = OffsetDateTime::now_utc()
        .format(format_description!(
            "[year][month][day]-[hour][minute][second]-[subsecond digits:3]"
        ))
        .map_err(std::io::Error::other)?;
    let with = |ending: &str| {
        let mut name = path.as_os_str().to_owned();
        name.push(ending);
        PathBuf::from(name)
    };
    fs::rename(path, with(&format!(".damaged-{time}")))?;
    let journal = with("-journal");
    if journal.exists() {
        fs::rename(journal, with(&format!(".damaged-{time}-journal")))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tables(connection: &Connection) -> Vec<String> {
        let mut query = connection
            .prepare("SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
            .unwrap();
        let names = query.query_map([], |row| row.get(0)).unwrap();
        names.collect::<Result<_, _>>().unwrap()
    }

    fn damaged_files(folder: &Path) -> Vec<PathBuf> {
        fs::read_dir(folder)
            .unwrap()
            .map(|entry| entry.unwrap().path())
            .filter(|path| path.to_string_lossy().contains(".damaged-"))
            .collect()
    }

    #[test]
    fn migrations_are_valid() {
        Migrations::from_slice(MIGRATIONS).validate().unwrap();
    }

    #[test]
    fn makes_the_folder_and_the_file_the_first_time() {
        let folder = tempfile::tempdir().unwrap();
        let inside = folder.path().join("a/b");
        let database = open(&inside).unwrap();
        assert_eq!(database.notice, None);
        assert_eq!(
            tables(&database.connection),
            ["app_settings", "recent_files"]
        );
        assert!(inside.join(FILE_NAME).exists());
    }

    #[test]
    fn copies_that_start_together_can_all_use_the_file() {
        for _ in 0..20 {
            let folder = tempfile::tempdir().unwrap();
            let together = std::sync::Barrier::new(2);
            let start = || {
                together.wait();
                open(folder.path()).unwrap().notice
            };
            let notices = std::thread::scope(|scope| {
                [scope.spawn(start), scope.spawn(start)].map(|copy| copy.join().unwrap())
            });
            assert_eq!(notices, [None, None]);
        }
    }

    #[test]
    fn puts_a_file_that_is_no_database_aside_and_starts_new() {
        let folder = tempfile::tempdir().unwrap();
        let garbage = vec![b'x'; 5000];
        fs::write(folder.path().join(FILE_NAME), &garbage).unwrap();
        let database = open(folder.path()).unwrap();
        assert_eq!(database.notice, Some(StartNotice::DatabaseReplaced));
        assert_eq!(
            tables(&database.connection),
            ["app_settings", "recent_files"]
        );
        let kept = damaged_files(folder.path());
        assert_eq!(kept.len(), 1);
        assert_eq!(fs::read(&kept[0]).unwrap(), garbage);
        drop(database);
        assert_eq!(open(folder.path()).unwrap().notice, None);
    }

    #[test]
    fn finds_damage_inside_a_real_database() {
        let folder = tempfile::tempdir().unwrap();
        let path = folder.path().join(FILE_NAME);
        let database = open(folder.path()).unwrap();
        database
            .connection
            .execute_batch(
                "WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 500)
                 INSERT INTO app_settings SELECT 'k' || i, hex(randomblob(100)), '' FROM n;",
            )
            .unwrap();
        drop(database);
        let mut bytes = fs::read(&path).unwrap();
        let middle = bytes.len() / 2;
        bytes[middle..middle + 8192].fill(0xAB);
        fs::write(&path, bytes).unwrap();
        let database = open(folder.path()).unwrap();
        assert_eq!(database.notice, Some(StartNotice::DatabaseReplaced));
        assert_eq!(damaged_files(folder.path()).len(), 1);
    }

    #[test]
    fn updates_an_old_file_and_keeps_its_data() {
        let folder = tempfile::tempdir().unwrap();
        let old = open(folder.path()).unwrap();
        old.connection
            .execute(
                "INSERT INTO app_settings VALUES ('theme', '\"dark\"', '')",
                [],
            )
            .unwrap();
        drop(old);
        let newer: Vec<M> = MIGRATIONS
            .iter()
            .cloned()
            .chain([M::up("CREATE TABLE later (id INTEGER)")])
            .collect();
        let database = open_with(folder.path(), &newer).unwrap();
        assert_eq!(database.notice, None);
        assert_eq!(
            tables(&database.connection),
            ["app_settings", "later", "recent_files"]
        );
        let count: i64 = database
            .connection
            .query_row("SELECT count(*) FROM app_settings", [], |row| row.get(0))
            .unwrap();
        assert_eq!(count, 1);
    }

    #[test]
    fn leaves_the_file_of_a_newer_version_alone() {
        let folder = tempfile::tempdir().unwrap();
        let path = folder.path().join(FILE_NAME);
        let database = open(folder.path()).unwrap();
        database
            .connection
            .pragma_update(None, "user_version", 99)
            .unwrap();
        drop(database);
        let before = fs::read(&path).unwrap();
        let database = open(folder.path()).unwrap();
        assert_eq!(database.notice, Some(StartNotice::DatabaseNewer));
        assert_eq!(
            tables(&database.connection),
            ["app_settings", "recent_files"]
        );
        assert_eq!(fs::read(&path).unwrap(), before);
    }

    #[test]
    fn works_in_memory_when_the_folder_cannot_be_made() {
        let folder = tempfile::tempdir().unwrap();
        let file = folder.path().join("file");
        fs::write(&file, "").unwrap();
        let database = open(&file).unwrap();
        assert_eq!(database.notice, Some(StartNotice::DatabaseUnavailable));
        assert_eq!(
            tables(&database.connection),
            ["app_settings", "recent_files"]
        );
    }
}
