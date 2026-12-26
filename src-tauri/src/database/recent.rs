//! The list of files that were opened last.

use std::path::{Path, PathBuf};

use rusqlite::{Connection, OptionalExtension, params};

/// Files without a star that are kept; the oldest are forgotten first.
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
    /// Whether the person marked it with a star.
    pub is_starred: bool,
    /// Pictures of the first pages as data URLs.
    pub previews: Vec<String>,
    /// When it was opened, in UTC as ISO 8601.
    pub opened_at: String,
}

/// Puts a file at the top of the list. A star it has already stays.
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
        "DELETE FROM recent_files WHERE is_starred = 0 AND id NOT IN
           (SELECT id FROM recent_files WHERE is_starred = 0
            ORDER BY opened_at DESC, id DESC LIMIT ?1)",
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
        "SELECT id, file_path, file_name, page_count, is_protected, previews_json, opened_at,
                is_starred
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
            is_starred: row.get(7)?,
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

/// Marks a file with a star, or takes the star away.
///
/// # Errors
///
/// Returns the SQLite error when it cannot be written.
pub fn star(connection: &Connection, id: i64, is_starred: bool) -> rusqlite::Result<()> {
    connection.execute(
        "UPDATE recent_files SET is_starred = ?2 WHERE id = ?1",
        params![id, is_starred],
    )?;
    Ok(())
}

/// Writes down where a moved file is now. It keeps its star, and so does a file that was on the
/// list with the new place already; the two become one.
///
/// # Errors
///
/// Returns the SQLite error when it cannot be written. The list is unchanged then.
pub fn relocate(
    connection: &mut Connection,
    id: i64,
    path: &Path,
    name: &str,
) -> rusqlite::Result<()> {
    let transaction = connection.transaction()?;
    if let Some(path) = path.to_str() {
        transaction.execute(
            "UPDATE recent_files SET is_starred = 1 WHERE id = ?1 AND EXISTS
               (SELECT 1 FROM recent_files WHERE file_path = ?2 AND is_starred = 1)",
            params![id, path],
        )?;
        transaction.execute(
            "DELETE FROM recent_files WHERE file_path = ?2 AND id <> ?1",
            params![id, path],
        )?;
        transaction.execute(
            "UPDATE recent_files SET file_path = ?2, file_name = ?3 WHERE id = ?1",
            params![id, path, name],
        )?;
    } else {
        // Such a path cannot be stored, see `remember`.
        transaction.execute("DELETE FROM recent_files WHERE id = ?1", [id])?;
    }
    transaction.commit()
}

/// Finds the page where a file was left.
///
/// # Errors
///
/// Returns the SQLite error when the table cannot be read.
pub fn last_page(connection: &Connection, path: &Path) -> rusqlite::Result<Option<u32>> {
    let page = connection
        .query_row(
            "SELECT last_page FROM recent_files WHERE file_path = ?1",
            [path.to_str()],
            |row| row.get(0),
        )
        .optional()?;
    Ok(page.flatten())
}

/// Writes down where a file was left. Does nothing for a file that is not on the list.
///
/// # Errors
///
/// Returns the SQLite error when it cannot be written.
pub fn leave_at(connection: &Connection, path: &Path, page: u32) -> rusqlite::Result<()> {
    connection.execute(
        "UPDATE recent_files SET last_page = ?2 WHERE file_path = ?1",
        params![path.to_str(), page],
    )?;
    Ok(())
}

/// Forgets where all files were left.
///
/// # Errors
///
/// Returns the SQLite error when it cannot be written.
pub fn clear_pages(connection: &Connection) -> rusqlite::Result<()> {
    connection.execute(
        "UPDATE recent_files SET last_page = NULL WHERE last_page IS NOT NULL",
        [],
    )?;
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
    fn a_star_stays_until_it_is_taken_away() {
        let folder = tempfile::tempdir().unwrap();
        let mut connection = open(folder.path()).unwrap().connection;
        add(&mut connection, "starred.pdf", &[]);
        let id = list(&connection).unwrap()[0].id;
        star(&connection, id, true).unwrap();
        for number in 0..=KEPT {
            add(&mut connection, &format!("{number}.pdf"), &[]);
        }
        let files = list(&connection).unwrap();
        assert_eq!(files.len(), KEPT as usize + 1);
        assert!(files.iter().all(|file| file.is_starred == (file.id == id)));
        add(&mut connection, "starred.pdf", &[]);
        let find = |connection: &Connection| {
            let files = list(connection).unwrap();
            files.into_iter().find(|file| file.id == id).unwrap()
        };
        assert!(find(&connection).is_starred);
        star(&connection, id, false).unwrap();
        assert!(!find(&connection).is_starred);
    }

    #[test]
    fn a_moved_file_keeps_its_star_and_is_listed_once() {
        let folder = tempfile::tempdir().unwrap();
        let mut connection = open(folder.path()).unwrap().connection;
        let new = Path::new("/files").join("new.pdf");
        add(&mut connection, "old.pdf", &[]);
        let id = list(&connection).unwrap()[0].id;
        add(&mut connection, "new.pdf", &[]);
        star(&connection, id, true).unwrap();
        relocate(&mut connection, id, &new, "new.pdf").unwrap();
        let files = list(&connection).unwrap();
        assert_eq!(files.len(), 1);
        assert_eq!(files[0].path, new);
        assert!(files[0].is_starred);
        // The star of the other one counts as well.
        add(&mut connection, "third.pdf", &[]);
        let third = list(&connection).unwrap()[0].id;
        relocate(&mut connection, third, &new, "new.pdf").unwrap();
        let files = list(&connection).unwrap();
        assert_eq!((files.len(), files[0].is_starred), (1, true));
    }

    #[test]
    fn a_file_knows_where_it_was_left() {
        let folder = tempfile::tempdir().unwrap();
        let mut connection = open(folder.path()).unwrap().connection;
        let path = Path::new("/files").join("long.pdf");
        leave_at(&connection, &path, 5).unwrap();
        assert_eq!(last_page(&connection, &path).unwrap(), None);
        add(&mut connection, "long.pdf", &[]);
        assert_eq!(last_page(&connection, &path).unwrap(), None);
        leave_at(&connection, &path, 7).unwrap();
        // Opening it again keeps the page.
        add(&mut connection, "long.pdf", &[]);
        assert_eq!(last_page(&connection, &path).unwrap(), Some(7));
        clear_pages(&connection).unwrap();
        assert_eq!(last_page(&connection, &path).unwrap(), None);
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
        star(&connection, id, true).unwrap();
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
