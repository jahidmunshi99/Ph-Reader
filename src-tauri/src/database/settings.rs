//! Reads and writes the settings. A value that is missing or not understood becomes its default, so
//! that one bad row never costs the person the rest.

use std::path::{Path, PathBuf};

use rusqlite::{Connection, OptionalExtension, params};
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};

use crate::updates::Record;

/// Which colours the app uses.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Theme {
    /// The same as the system, including its high contrast.
    #[default]
    System,
    /// Always light.
    Light,
    /// Always dark.
    Dark,
}

/// How much room rows in lists and menus have.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Spacing {
    /// As designed.
    #[default]
    Comfortable,
    /// Rows are a little lower.
    Compact,
}

/// The colour around the pages of a document.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum PageArea {
    /// That of the theme.
    #[default]
    Theme,
    /// Always light.
    Light,
    /// Always dark.
    Dark,
}

/// The zoom of a document that was just opened.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum FirstZoom {
    /// The width of the window, up to 125 %.
    #[default]
    Auto,
    /// The width of the window.
    PageWidth,
    /// A whole page.
    PageFit,
    /// 100 %.
    Actual,
}

/// How the pages of a document that was just opened are placed.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum FirstLayout {
    /// One page at a time.
    Single,
    /// One below the other.
    #[default]
    Continuous,
    /// Two side by side.
    Two,
}

/// Everything the person can set. In step with `settingsSchema` in
/// `src/services/native/settings.js`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Settings {
    /// Which colours the app uses.
    pub theme: Theme,
    /// Turns off sliding and fading, also when the system does not ask for it.
    pub reduce_motion: bool,
    /// How much room rows have.
    pub spacing: Spacing,
    /// The colour around the pages.
    pub page_area: PageArea,
    /// The zoom of a document that was just opened.
    pub first_zoom: FirstZoom,
    /// How its pages are placed.
    pub first_layout: FirstLayout,
    /// Opens a recent file at the page where it was left.
    pub continue_reading: bool,
    /// Marks the links on the pages.
    pub show_links: bool,
    /// Shows the address of a link in a document and asks before it is opened.
    pub ask_links: bool,
    /// Lists the files that were opened on Home.
    pub remember_files: bool,
    /// Keeps small pictures of the first pages of those files.
    pub show_previews: bool,
    /// Shows the recent files as a list instead of cards.
    pub recent_as_list: bool,
    /// Keeps unsaved work on the disk, so that it is there after a crash.
    pub keep_unsaved: bool,
    /// Whether to look for updates once a day; nothing until the person has answered that question.
    pub check_updates: Option<bool>,
    /// Offers beta versions too.
    pub beta_updates: bool,
    /// The version that the person does not want to be told about.
    pub skipped_update: Option<String>,
    /// The name that is written into comments; empty for that of the account.
    pub comment_name: String,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            theme: Theme::System,
            reduce_motion: false,
            spacing: Spacing::Comfortable,
            page_area: PageArea::Theme,
            first_zoom: FirstZoom::Auto,
            first_layout: FirstLayout::Continuous,
            continue_reading: true,
            show_links: false,
            ask_links: true,
            remember_files: true,
            show_previews: true,
            recent_as_list: false,
            keep_unsaved: true,
            check_updates: None,
            beta_updates: false,
            skipped_update: None,
            comment_name: String::new(),
        }
    }
}

/// Reads all settings.
///
/// # Errors
///
/// Returns the SQLite error when the table cannot be read.
pub fn load(connection: &Connection) -> rusqlite::Result<Settings> {
    let default = Settings::default();
    Ok(Settings {
        theme: read(connection, "theme", default.theme)?,
        reduce_motion: read(connection, "reduceMotion", default.reduce_motion)?,
        spacing: read(connection, "spacing", default.spacing)?,
        page_area: read(connection, "pageArea", default.page_area)?,
        first_zoom: read(connection, "firstZoom", default.first_zoom)?,
        first_layout: read(connection, "firstLayout", default.first_layout)?,
        continue_reading: read(connection, "continueReading", default.continue_reading)?,
        show_links: read(connection, "showLinks", default.show_links)?,
        ask_links: read(connection, "askLinks", default.ask_links)?,
        remember_files: read(connection, "rememberFiles", default.remember_files)?,
        show_previews: read(connection, "showPreviews", default.show_previews)?,
        recent_as_list: read(connection, "recentAsList", default.recent_as_list)?,
        keep_unsaved: read(connection, "keepUnsaved", default.keep_unsaved)?,
        check_updates: read(connection, "checkUpdates", default.check_updates)?,
        beta_updates: read(connection, "betaUpdates", default.beta_updates)?,
        skipped_update: read(connection, "skippedUpdate", default.skipped_update)?,
        comment_name: read(connection, "commentName", default.comment_name)?,
    })
}

/// Writes all settings, or none of them when one fails.
///
/// # Errors
///
/// Returns the SQLite error, for example when the disk is full.
pub fn save(connection: &mut Connection, settings: &Settings) -> rusqlite::Result<()> {
    let transaction = connection.transaction()?;
    write(&transaction, "theme", &settings.theme)?;
    write(&transaction, "reduceMotion", &settings.reduce_motion)?;
    write(&transaction, "spacing", &settings.spacing)?;
    write(&transaction, "pageArea", &settings.page_area)?;
    write(&transaction, "firstZoom", &settings.first_zoom)?;
    write(&transaction, "firstLayout", &settings.first_layout)?;
    write(&transaction, "continueReading", &settings.continue_reading)?;
    write(&transaction, "showLinks", &settings.show_links)?;
    write(&transaction, "askLinks", &settings.ask_links)?;
    write(&transaction, "rememberFiles", &settings.remember_files)?;
    write(&transaction, "showPreviews", &settings.show_previews)?;
    write(&transaction, "recentAsList", &settings.recent_as_list)?;
    write(&transaction, "keepUnsaved", &settings.keep_unsaved)?;
    write(&transaction, "checkUpdates", &settings.check_updates)?;
    write(&transaction, "betaUpdates", &settings.beta_updates)?;
    write(&transaction, "skippedUpdate", &settings.skipped_update)?;
    write(&transaction, "commentName", &settings.comment_name)?;
    transaction.commit()
}

/// Name of the row that [`save_office`] writes. It is no setting that the interface knows, because the
/// interface never sees a path.
const OFFICE: &str = "officeProgram";

/// Reads where the person said that LibreOffice is.
///
/// # Errors
///
/// Returns the SQLite error when the table cannot be read.
pub fn load_office(connection: &Connection) -> rusqlite::Result<Option<PathBuf>> {
    read(connection, OFFICE, None)
}

/// Remembers where LibreOffice is.
///
/// # Errors
///
/// Returns the SQLite error, for example when the disk is full.
pub fn save_office(connection: &Connection, program: &Path) -> rusqlite::Result<()> {
    write(connection, OFFICE, &program)
}

/// Name of the row that [`save_updates`] writes.
const UPDATES: &str = "updates";

/// Reads what is known about updates.
///
/// # Errors
///
/// Returns the SQLite error when the table cannot be read.
pub fn load_updates(connection: &Connection) -> rusqlite::Result<Record> {
    read(connection, UPDATES, Record::default())
}

/// Remembers what is known about updates.
///
/// # Errors
///
/// Returns the SQLite error, for example when the disk is full.
pub fn save_updates(connection: &Connection, record: &Record) -> rusqlite::Result<()> {
    write(connection, UPDATES, record)
}

fn read<T: DeserializeOwned>(
    connection: &Connection,
    key: &str,
    default: T,
) -> rusqlite::Result<T> {
    let json: Option<String> = connection
        .query_row(
            "SELECT value_json FROM app_settings WHERE key = ?1",
            [key],
            |row| row.get(0),
        )
        .optional()?;
    let Some(json) = json else {
        return Ok(default);
    };
    Ok(serde_json::from_str(&json).unwrap_or_else(|error| {
        log::warn!("The setting {key} is not understood, using its default: {error}");
        default
    }))
}

fn write<T: Serialize>(connection: &Connection, key: &str, value: &T) -> rusqlite::Result<()> {
    let json = serde_json::to_string(value)
        .map_err(|error| rusqlite::Error::ToSqlConversionFailure(error.into()))?;
    connection.execute(
        "INSERT INTO app_settings (key, value_json, updated_at)
         VALUES (?1, ?2, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
         ON CONFLICT (key) DO UPDATE SET
           value_json = excluded.value_json, updated_at = excluded.updated_at
         WHERE value_json <> excluded.value_json",
        params![key, json],
    )?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::super::open;
    use super::*;

    #[test]
    fn starts_with_the_defaults_and_remembers_changes() {
        let folder = tempfile::tempdir().unwrap();
        let mut database = open(folder.path()).unwrap();
        assert_eq!(load(&database.connection).unwrap(), Settings::default());
        let changed = Settings {
            theme: Theme::Dark,
            reduce_motion: true,
            spacing: Spacing::Compact,
            page_area: PageArea::Dark,
            first_zoom: FirstZoom::PageWidth,
            first_layout: FirstLayout::Two,
            continue_reading: false,
            show_links: true,
            ask_links: false,
            remember_files: false,
            show_previews: false,
            recent_as_list: true,
            keep_unsaved: false,
            check_updates: Some(true),
            beta_updates: true,
            skipped_update: Some("1.2.0".into()),
            comment_name: "Ana".into(),
        };
        save(&mut database.connection, &changed).unwrap();
        assert_eq!(load_office(&database.connection).unwrap(), None);
        save_office(&database.connection, Path::new("/apps/soffice")).unwrap();
        drop(database);
        let database = open(folder.path()).unwrap();
        assert_eq!(load(&database.connection).unwrap(), changed);
        let program = load_office(&database.connection).unwrap();
        assert_eq!(program.as_deref(), Some(Path::new("/apps/soffice")));
    }

    #[test]
    fn a_value_that_is_not_understood_does_not_cost_the_others() {
        let folder = tempfile::tempdir().unwrap();
        let database = open(folder.path()).unwrap();
        database
            .connection
            .execute_batch(
                "INSERT INTO app_settings VALUES ('theme', '\"purple\"', ''), ('reduceMotion', 'true', '');",
            )
            .unwrap();
        let settings = load(&database.connection).unwrap();
        assert_eq!(settings.theme, Theme::System);
        assert!(settings.reduce_motion);
    }

    #[test]
    fn a_failed_save_changes_nothing() {
        let folder = tempfile::tempdir().unwrap();
        let mut database = open(folder.path()).unwrap();
        database
            .connection
            .execute_batch(
                "CREATE TRIGGER full BEFORE INSERT ON app_settings WHEN NEW.key = 'reduceMotion'
                 BEGIN SELECT RAISE(ABORT, 'disk full'); END;",
            )
            .unwrap();
        let changed = Settings {
            theme: Theme::Dark,
            reduce_motion: true,
            spacing: Spacing::Compact,
            page_area: PageArea::Dark,
            first_zoom: FirstZoom::PageWidth,
            first_layout: FirstLayout::Two,
            continue_reading: false,
            show_links: true,
            ask_links: false,
            remember_files: false,
            show_previews: false,
            recent_as_list: true,
            keep_unsaved: false,
            check_updates: Some(true),
            beta_updates: true,
            skipped_update: Some("1.2.0".into()),
            comment_name: "Ana".into(),
        };
        save(&mut database.connection, &changed).unwrap_err();
        assert_eq!(load(&database.connection).unwrap(), Settings::default());
    }
}
