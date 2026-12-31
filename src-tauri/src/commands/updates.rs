//! Looks for a newer version of the app and installs it. Nothing here runs by itself: the interface
//! asks, and a check that the person did not ask for is refused unless they have agreed to it.

use std::path::PathBuf;

use serde::Serialize;
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager, Runtime, State, Url};
use tauri_plugin_updater::UpdaterExt;
use time::OffsetDateTime;

use super::recovery;
use super::settings::Store;
use crate::database::settings;
use crate::documents::Documents;
use crate::errors::AppError;
use crate::recovery::Recovery;
use crate::updates::{self, Installed, News, Updates};

/// What is known about updates without asking anybody.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Known {
    /// When GitHub last told what is new, in UTC as ISO 8601.
    checked_at: Option<String>,
    /// The newer version that was found then.
    found: Option<String>,
    /// The versions that ran on this computer, the newest first.
    history: Vec<Installed>,
}

/// The answer to a check.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Checked {
    /// Whether GitHub was asked. An automatic check is left out when it is not allowed or not due.
    was_asked: bool,
    /// When GitHub last told what is new, in UTC as ISO 8601.
    checked_at: Option<String>,
    /// The newer version, or nothing when this one is the newest.
    news: Option<News>,
}

/// Reads what is known about updates, and notes the running version in the history. Asks nobody.
///
/// # Errors
///
/// `STORAGE` when the database cannot be used.
#[tauri::command(async)]
pub fn load_updates<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, Store>,
) -> Result<Known, AppError> {
    let version = &app.package_info().version;
    let (record, wants_beta) = store.open(&app, |database| {
        let mut record = settings::load_updates(&database.connection)?;
        if record.note_version(version, OffsetDateTime::now_utc()) {
            settings::save_updates(&database.connection, &record)?;
        }
        Ok((record, settings::load(&database.connection)?.beta_updates))
    })?;
    // It can be a beta version from before they were switched off.
    let found = record
        .found
        .filter(|found| wants_beta || !found.contains('-'));
    Ok(Known {
        checked_at: record.checked_at,
        found,
        history: record.history,
    })
}

/// Asks GitHub for a newer version. An automatic check does so only when the person has agreed to
/// them and the last one was a day ago, and says nothing about a version that they skipped.
///
/// # Errors
///
/// As [`updates::find`], and `STORAGE` when the database cannot be used.
#[tauri::command]
pub async fn check_update<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, Store>,
    updates: State<'_, Updates>,
    is_automatic: bool,
) -> Result<Checked, AppError> {
    let now = OffsetDateTime::now_utc();
    let (wishes, mut record) = store.open(&app, |database| {
        let connection = &database.connection;
        Ok((
            settings::load(connection)?,
            settings::load_updates(connection)?,
        ))
    })?;
    if is_automatic && !(wishes.check_updates == Some(true) && record.is_due(now)) {
        return Ok(Checked {
            was_asked: false,
            checked_at: record.checked_at,
            news: None,
        });
    }
    let version = &app.package_info().version;
    // On Windows the installer ends the app without a word, and temporary files would stay.
    let handle = app.clone();
    let updater = app.updater_builder().on_before_exit(move || {
        log::info!("An update takes over");
        handle.state::<Documents>().close_all();
        handle.cleanup_before_exit();
    });
    let found = match releases(&app) {
        Ok(address) => updates::find(updater, address, version, wishes.beta_updates).await,
        Err(error) => Err(error),
    }
    .inspect_err(|error| log::warn!("No update was found: {error}"));
    let name = found
        .as_ref()
        .map(|found| Some(found.as_ref()?.news.version.as_str()));
    record.note_answer(name, now);
    store.open(&app, |database| {
        settings::save_updates(&database.connection, &record)
    })?;
    let found = found?;
    let news = found.as_ref().map(|found| found.news.clone());
    updates.set_found(found);
    let is_skipped =
        |news: &News| is_automatic && Some(&news.version) == wishes.skipped_update.as_ref();
    Ok(Checked {
        was_asked: true,
        checked_at: record.checked_at,
        news: news.filter(|news| !is_skipped(news)),
    })
}

/// The address of the list of releases, from `tauri.conf.json`.
fn releases<R: Runtime>(app: &AppHandle<R>) -> Result<Url, AppError> {
    let updater = app.config().plugins.0.get("updater");
    let address = updater.and_then(|updater| updater["endpoints"][0].as_str());
    address
        .and_then(|address| Url::parse(address).ok())
        .ok_or_else(|| AppError::Internal("no address for updates".into()))
}

/// Downloads the version that was found and checks its signature. Sends the number of bytes that are
/// there; when it is the whole size, the signature is being checked. Gives false when it was stopped.
///
/// # Errors
///
/// As [`Updates::download`]; `APP_NOT_INSTALLED` when the app is in a place that cannot be changed.
#[tauri::command]
pub async fn download_update(
    updates: State<'_, Updates>,
    on_progress: Channel<u64>,
) -> Result<bool, AppError> {
    if !std::env::current_exe().is_ok_and(|program| updates::can_be_replaced(&program)) {
        return Err(AppError::AppNotInstalled);
    }
    updates
        .download(move |received| {
            // A window that is gone needs no news.
            let _ = on_progress.send(received);
        })
        .await
        .inspect_err(|error| log::error!("The update was not downloaded: {error}"))
}

/// Stops the download.
///
/// # Errors
///
/// Never fails today.
#[tauri::command]
pub fn stop_update(updates: State<'_, Updates>) -> Result<(), AppError> {
    updates.stop();
    Ok(())
}

/// Installs the downloaded version and starts it. The interface has asked about unsaved changes before.
///
/// # Errors
///
/// As [`Updates::install`]; `OTHER_COPY_RUNNING` when another window of the app would be ended too.
#[tauri::command(async)]
pub fn install_update<R: Runtime>(
    app: AppHandle<R>,
    updates: State<'_, Updates>,
    recovery: State<'_, Recovery>,
) -> Result<(), AppError> {
    let folder: PathBuf = recovery::folder(&app)?;
    if recovery.has_company(&folder)? {
        return Err(AppError::OtherCopyRunning);
    }
    updates
        .install()
        .inspect_err(|error| log::error!("The update was not installed: {error}"))?;
    log::info!("An update was installed");
    app.request_restart();
    Ok(())
}
