//! Reads and writes the settings. A value that is missing or not understood becomes its default, so
//! that one bad row never costs the person the rest.

use rusqlite::{Connection, OptionalExtension, params};
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};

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

/// Everything the person can set. In step with `settingsSchema` in
/// `src/services/native/settings.js`.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Settings {
    /// Which colours the app uses.
    pub theme: Theme,
    /// Turns off sliding and fading, also when the system does not ask for it.
    pub reduce_motion: bool,
}

/// Reads all settings.
///
/// # Errors
///
/// Returns the SQLite error when the table cannot be read.
pub fn load(connection: &Connection) -> rusqlite::Result<Settings> {
    Ok(Settings {
        theme: read(connection, "theme")?,
        reduce_motion: read(connection, "reduceMotion")?,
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
    transaction.commit()
}

fn read<T: DeserializeOwned + Default>(connection: &Connection, key: &str) -> rusqlite::Result<T> {
    let json: Option<String> = connection
        .query_row(
            "SELECT value_json FROM app_settings WHERE key = ?1",
            [key],
            |row| row.get(0),
        )
        .optional()?;
    let Some(json) = json else {
        return Ok(T::default());
    };
    Ok(serde_json::from_str(&json).unwrap_or_else(|error| {
        log::warn!("The setting {key} is not understood, using its default: {error}");
        T::default()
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
        };
        save(&mut database.connection, &changed).unwrap();
        drop(database);
        let database = open(folder.path()).unwrap();
        assert_eq!(load(&database.connection).unwrap(), changed);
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
        };
        save(&mut database.connection, &changed).unwrap_err();
        assert_eq!(load(&database.connection).unwrap(), Settings::default());
    }
}
