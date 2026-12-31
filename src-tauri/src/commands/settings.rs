//! Reads and changes the settings. The database is opened by the first command that needs it.

use std::path::Path;
use std::sync::{Mutex, PoisonError};

use serde::Serialize;
use tauri::{AppHandle, Manager, Runtime, State};

use crate::database::settings::{self, Settings};
use crate::database::{self, Database, StartNotice, recent};
use crate::errors::AppError;
use crate::logging;

/// The open database, shared by the commands.
#[derive(Debug, Default)]
pub struct Store(Mutex<Option<Database>>);

impl Store {
    /// Runs `work` with the database, which is opened in `folder` the first time.
    fn with<T>(
        &self,
        folder: &Path,
        work: impl FnOnce(&mut Database) -> rusqlite::Result<T>,
    ) -> Result<T, AppError> {
        // A panic in another command cannot leave a half-done change: SQLite rolls it back.
        let mut slot = self.0.lock().unwrap_or_else(PoisonError::into_inner);
        let database = match slot.take() {
            Some(database) => database,
            None => database::open(folder)?,
        };
        Ok(work(slot.insert(database))?)
    }

    /// Runs `work` with the database in the data folder of the app.
    pub(super) fn open<R: Runtime, T>(
        &self,
        app: &AppHandle<R>,
        work: impl FnOnce(&mut Database) -> rusqlite::Result<T>,
    ) -> Result<T, AppError> {
        self.with(&folder(app.path().app_data_dir())?, work)
    }
}

/// What the interface needs before it draws the window.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Start {
    /// The settings, with defaults for what was never set.
    pub settings: Settings,
    /// What happened to the database, if the user should know.
    pub notice: Option<StartNotice>,
    /// The folder with the settings, to show in Settings.
    pub data_folder: String,
    /// The log file.
    pub log_file: String,
    /// Name of the person's account, for comments until they choose another one; can be empty.
    pub account_name: String,
}

/// Reads the settings. Opens the database and, when it is damaged, replaces it.
///
/// # Errors
///
/// `STORAGE` when the settings cannot be read, `INTERNAL` when the system gives no data folder.
#[tauri::command(async)]
pub fn load_settings<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, Store>,
) -> Result<Start, AppError> {
    let data = folder(app.path().app_data_dir())?;
    let logs = folder(app.path().app_log_dir())?;
    let (settings, notice) = store.with(&data, |database| {
        Ok((settings::load(&database.connection)?, database.notice))
    })?;
    Ok(Start {
        settings,
        notice,
        data_folder: data.display().to_string(),
        log_file: logs.join(logging::FILE_NAME).display().to_string(),
        account_name: std::env::var(if cfg!(windows) { "USERNAME" } else { "USER" })
            .unwrap_or_default(),
    })
}

/// Saves all settings at once. Removes the previews of the recent files, and the pages where they were
/// left, when these are switched off.
///
/// # Errors
///
/// `STORAGE` when they cannot be written; the old ones stay.
#[tauri::command(async)]
pub fn save_settings<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, Store>,
    settings: Settings,
) -> Result<(), AppError> {
    store
        .open(&app, |database| {
            settings::save(&mut database.connection, &settings)?;
            if !settings.show_previews {
                recent::clear_previews(&database.connection)?;
            }
            if !settings.continue_reading {
                recent::clear_pages(&database.connection)?;
            }
            Ok(())
        })
        .inspect_err(|error| log::error!("The settings were not saved: {error}"))
}

/// Opens the place in the settings of Windows where the person chooses the app for PDF files. No app
/// can choose that itself.
///
/// # Errors
///
/// `INTERNAL` when it does not open, and always on other systems, which have no such place.
#[tauri::command(async)]
pub fn open_default_apps() -> Result<(), AppError> {
    #[cfg(windows)]
    let result = tauri_plugin_opener::open_url("ms-settings:defaultapps", None::<&str>)
        .map_err(|_| AppError::Internal("the settings do not open".into()));
    #[cfg(not(windows))]
    let result = Err(AppError::Internal("only Windows has these settings".into()));
    result
}

fn folder(path: tauri::Result<std::path::PathBuf>) -> Result<std::path::PathBuf, AppError> {
    path.map_err(|error| AppError::Internal(error.to_string()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn opens_the_database_once_and_keeps_it() {
        let folder = tempfile::tempdir().unwrap();
        let store = Store::default();
        let changed = Settings {
            reduce_motion: true,
            ..Settings::default()
        };
        store
            .with(folder.path(), |database| {
                settings::save(&mut database.connection, &changed)
            })
            .unwrap();
        // Another folder is ignored now, so this must be the same database.
        let read = store
            .with(Path::new("/nowhere"), |database| {
                settings::load(&database.connection)
            })
            .unwrap();
        assert_eq!(read, changed);
    }
}
