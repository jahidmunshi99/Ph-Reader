//! The list of files that were opened last.

use std::path::{Path, PathBuf};

use rusqlite::{Connection, OptionalExtension, params};

/// Files that are kept; the oldest are forgotten first.
pub const KEPT: u32 = 24;

/// What is known about a file from opening it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RecentFile {
    /// Number for the other functions.
    pub id: i64,
    /// Where it was.
    pub path: PathBuf,
    /// Name without the folder.
    pub name: String,
    /// Number of pages.
    pub page_count: u32,
    /// Whether it needs a password.
    pub is_protected: bool,
    /// Pictures of the first pages as data URLs.
    pub previews: Vec<String>,
    /// When it was opened, in UTC as ISO 8601.
    pub opened_at: String,
}

/// Puts a file at the top of the list.
///
/// # Errors
///
/// Returns the SQLite error, for example when the disk is full. The list is unchanged then.
pub fn remember(
    connection: &mut Connection,
    path: &Path,
    name: &str,
    page_count: u32,
    is_protected: bool,
    previews: &[String],
) -> rusqlite::Result<()> {
    // A path that is no valid text cannot be stored, so the file is only not listed.
    let Some(path) = path.to_str() else {
        return Ok(());
    };
    let previews = serde_json::to_string(previews)
        .map_err(|error| rusqlite::Error::ToSqlConversionFailure(error.into()))?;
    let transaction = connection.transaction()?;
    transaction.execute(
        "INSERT INTO recent_files
           (file_path, file_name, page_count, is_protected, previews_json, opened_at)
         VALUES (?1, ?2, ?3, ?4, ?5, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
         ON CONFLICT (file_path) DO UPDATE SET
           file_name = excluded.file_name, page_count = excluded.page_count,
           is_protected = excluded.is_protected, previews_json = excluded.previews_json,
           opened_at = excluded.opened_at",
        params![path, name, page_count, is_protected, previews],
    )?;
    transaction.execute(
        "DELETE FROM recent_files WHERE id NOT IN
           (SELECT id FROM recent_files ORDER BY opened_at DESC, id DESC LIMIT ?1)",
        [KEPT],
    )?;
    transaction.commit()
}

/// Lists the files, the newest first.
///
/// # Errors
///
/// Returns the SQLite error when the table cannot be read.
pub fn list(connection: &Connection) -> rusqlite::Result<Vec<RecentFile>> {
    let mut query = connection.prepare(
        "SELECT id, file_path, file_name, page_count, is_protected, previews_json, opened_at
         FROM recent_files ORDER BY opened_at DESC, id DESC",
    )?;
    let files = query.query_map([], |row| {
        let path: String = row.get(1)?;
        let previews: String = row.get(5)?;
        Ok(RecentFile {
            id: row.get(0)?,
            path: path.into(),
            name: row.get(2)?,
            page_count: row.get(3)?,
            is_protected: row.get(4)?,
            previews: serde_json::from_str(&previews).unwrap_or_default(),
            opened_at: row.get(6)?,
        })
    })?;
    files.collect()
}

/// Finds where a file was.
///
/// # Errors
///
/// Returns the SQLite error when the table cannot be read.
pub fn path_of(connection: &Connection, id: i64) -> rusqlite::Result<Option<PathBuf>> {
    connection
        .query_row(
            "SELECT file_path FROM recent_files WHERE id = ?1",
            [id],
            |row| row.get::<_, String>(0),
        )
        .optional()
        .map(|path| path.map(PathBuf::from))
}

/// Takes one file off the list.
///
/// # Errors
///
/// Returns the SQLite error when it cannot be written.
pub fn forget(connection: &Connection, id: i64) -> rusqlite::Result<()> {
    connection.execute("DELETE FROM recent_files WHERE id = ?1", [id])?;
    Ok(())
}

/// Takes all files off the list and frees their space, so that nothing of them stays in the file.
///
/// # Errors
///
/// Returns the SQLite error when it cannot be written.
pub fn clear(connection: &Connection) -> rusqlite::Result<()> {
    connection.execute_batch("DELETE FROM recent_files; VACUUM;")
}

/// Removes the pictures of all files and keeps the list.
///
/// # Errors
///
/// Returns the SQLite error when it cannot be written.
pub fn clear_previews(connection: &Connection) -> rusqlite::Result<()> {
    let changed = connection.execute(
        "UPDATE recent_files SET previews_json = '[]' WHERE previews_json <> '[]'",
        [],
    )?;
    if changed > 0 {
        connection.execute_batch("VACUUM")?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::super::open;
    use super::*;

    fn names(connection: &Connection) -> Vec<String> {
        let files = list(connection).unwrap();
        files.into_iter().map(|file| file.name).collect()
    }

    fn add(connection: &mut Connection, name: &str, previews: &[String]) {
        let path = Path::new("/files").join(name);
        remember(connection, &path, name, 3, false, previews).unwrap();
    }

    #[test]
    fn the_newest_is_first_and_the_oldest_is_forgotten() {
        let folder = tempfile::tempdir().unwrap();
        let mut connection = open(folder.path()).unwrap().connection;
        for number in 0..=KEPT {
            add(&mut connection, &format!("{number}.pdf"), &[]);
        }
        assert_eq!(names(&connection).len(), KEPT as usize);
        assert!(!names(&connection).contains(&"0.pdf".to_owned()));
        std::thread::sleep(std::time::Duration::from_millis(5));
        add(&mut connection, "3.pdf", &["data:a".into()]);
        let files = list(&connection).unwrap();
        assert_eq!(files.len(), KEPT as usize);
        assert_eq!(files[0].name, "3.pdf");
        assert_eq!(files[0].previews, ["data:a"]);
        let path = path_of(&connection, files[0].id).unwrap();
        assert_eq!(path, Some(Path::new("/files").join("3.pdf")));
    }

    #[test]
    fn nothing_stays_after_clearing() {
        let folder = tempfile::tempdir().unwrap();
        let mut connection = open(folder.path()).unwrap().connection;
        add(&mut connection, "private.pdf", &["data:picture".into()]);
        clear_previews(&connection).unwrap();
        assert!(list(&connection).unwrap()[0].previews.is_empty());
        add(&mut connection, "other.pdf", &[]);
        let id = list(&connection).unwrap()[0].id;
        forget(&connection, id).unwrap();
        assert_eq!(names(&connection), ["private.pdf"]);
        clear(&connection).unwrap();
        assert!(names(&connection).is_empty());
        assert_eq!(path_of(&connection, 1).unwrap(), None);
        drop(connection);
        let bytes = std::fs::read(folder.path().join(super::super::FILE_NAME)).unwrap();
        for word in ["private.pdf", "data:picture"] {
            assert!(
                !bytes
                    .windows(word.len())
                    .any(|part| part == word.as_bytes())
            );
        }
    }
}
