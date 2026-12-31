//! Finds a newer version of the app on GitHub, downloads it, checks its signature and installs it.
//!
//! The list of releases tells which versions there are. A release can be installed when it has a file
//! `update.json` (made by `scripts/make-update.js`), which gives for each system the address of the new
//! version and its signature. Neither the list nor that file is signed. What counts is the signature of
//! the downloaded version: it is made with the private key of the project, covers the version number
//! too, and is checked with the public key in `tauri.conf.json` after the download and once more before
//! installing. Without a good signature nothing is written to the disk.

use std::fs::File;
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::Path;
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::Duration;

use reqwest::{Client, ClientBuilder, Url};
use semver::Version;
use serde::{Deserialize, Serialize};
use tauri_plugin_updater::{Error, Update, UpdaterBuilder};
use time::OffsetDateTime;
use time::format_description::well_known::Rfc3339;

use crate::errors::AppError;

/// Name of the file that makes a release one that can be installed from the app.
const MANIFEST: &str = "update.json";

/// How long GitHub may take to say what is new.
const PATIENCE: Duration = Duration::from_secs(20);

/// How long a download may stand still.
const PAUSE: Duration = Duration::from_secs(60);

/// The time between two checks that nobody asked for.
const DAY: time::Duration = time::Duration::DAY;

/// How many versions the history keeps.
const HISTORY: usize = 20;

/// What the app remembers about updates between two starts.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Record {
    /// When GitHub was last asked, also without a useful answer. In UTC as ISO 8601.
    pub asked_at: Option<String>,
    /// When GitHub last told what is new.
    pub checked_at: Option<String>,
    /// The newer version that was found then.
    pub found: Option<String>,
    /// The versions that ran on this computer, the newest first.
    pub history: Vec<Installed>,
}

/// A version that ran on this computer.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Installed {
    /// The version, for example `0.3.0`.
    pub version: String,
    /// When it ran for the first time, in UTC as ISO 8601.
    pub since: String,
}

impl Record {
    /// Notes the version that is running. Tells if anything is different now.
    pub fn note_version(&mut self, version: &Version, now: OffsetDateTime) -> bool {
        let before = self.clone();
        let version_text = version.to_string();
        if self.history.first().map(|last| &last.version) != Some(&version_text) {
            self.history.insert(
                0,
                Installed {
                    version: version_text,
                    since: text_of(now),
                },
            );
            self.history.truncate(HISTORY);
        }
        // What was found is installed by now, perhaps by hand.
        self.found.take_if(|found| !is_newer(found, version));
        *self != before
    }

    /// Tells if a day has passed since GitHub was asked. A clock that was set back does not stop it.
    pub fn is_due(&self, now: OffsetDateTime) -> bool {
        let asked = self.asked_at.as_deref();
        asked
            .and_then(|asked| OffsetDateTime::parse(asked, &Rfc3339).ok())
            .is_none_or(|asked| now < asked || now - asked >= DAY)
    }

    /// Notes that GitHub was asked, and what it said. An error is no answer.
    pub fn note_answer(&mut self, found: Result<Option<&str>, &AppError>, now: OffsetDateTime) {
        self.asked_at = Some(text_of(now));
        if let Ok(found) = found {
            self.checked_at = Some(text_of(now));
            self.found = found.map(str::to_owned);
        }
    }
}

fn is_newer(found: &str, version: &Version) -> bool {
    Version::parse(found).is_ok_and(|found| found > *version)
}

/// Writes a time in UTC as ISO 8601.
fn text_of(time: OffsetDateTime) -> String {
    time.format(&Rfc3339).unwrap_or_default()
}

/// A release in the answer of GitHub, as far as it matters here.
#[derive(Debug, Deserialize)]
struct Release {
    tag_name: String,
    draft: bool,
    published_at: Option<String>,
    assets: Vec<Asset>,
}

#[derive(Debug, Deserialize)]
struct Asset {
    name: String,
    size: u64,
    browser_download_url: Url,
}

impl Release {
    fn version(&self) -> Option<Version> {
        Version::parse(self.tag_name.strip_prefix('v')?).ok()
    }

    fn manifest(&self) -> Option<&Asset> {
        self.assets.iter().find(|asset| asset.name == MANIFEST)
    }
}

/// Picks the newest release that is newer than `current`. A beta version, such as `1.0.0-beta.2`, is
/// only taken when it is wanted. A version before 1.0 is no beta version by itself.
fn newest(releases: Vec<Release>, current: &Version, wants_beta: bool) -> Option<Release> {
    releases
        .into_iter()
        .filter(|release| !release.draft && release.manifest().is_some())
        .filter_map(|release| Some((release.version()?, release)))
        .filter(|(version, _)| version > current && (wants_beta || version.pre.is_empty()))
        .max_by(|(a, _), (b, _)| a.cmp(b))
        .map(|(_, release)| release)
}

/// What is new in a version, for the interface.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
pub struct Changes {
    /// What was added or works in another way.
    pub new: Vec<String>,
    /// What was wrong before.
    pub fixed: Vec<String>,
}

/// A newer version, for the interface.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct News {
    /// The version, for example `0.3.0`.
    pub version: String,
    /// Bytes of the download.
    pub size: u64,
    /// When it was published, in UTC as ISO 8601.
    pub published_at: Option<String>,
    /// What is different.
    pub changes: Changes,
}

/// A newer version that can be downloaded.
#[derive(Clone)]
pub struct Found {
    /// What the interface shows.
    pub news: News,
    update: Update,
}

impl std::fmt::Debug for Found {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_tuple("Found").field(&self.news).finish()
    }
}

/// Settings for every request. GitHub gets the name of the app and nothing about the person.
fn careful(client: ClientBuilder) -> ClientBuilder {
    client
        .user_agent("PhReader")
        .connect_timeout(PATIENCE)
        .read_timeout(PAUSE)
        // Tests have a server on their own computer.
        .https_only(!cfg!(debug_assertions))
}

fn client() -> Result<Client, AppError> {
    if rustls::crypto::CryptoProvider::get_default().is_none() {
        #[expect(
            deprecated,
            reason = "the updater uses it too; the other choice needs a C library"
        )]
        let provider = rustls::crypto::ring::default_provider();
        // It fails only when another thread was faster, and then there is one.
        let _ = provider.install_default();
    }
    careful(ClientBuilder::new())
        .timeout(PATIENCE)
        .build()
        .map_err(unreachable)
}

// The message says which address; there is nothing about the person in it.
fn unreachable(error: reqwest::Error) -> AppError {
    AppError::UpdateUnreachable(error.to_string())
}

/// Asks GitHub for a newer version. `releases` is the address of the list.
///
/// # Errors
///
/// `UPDATE_UNREACHABLE` without a useful answer, `UPDATE_NOT_VERIFIED` when the files of the release
/// contradict each other.
pub async fn find(
    updater: UpdaterBuilder,
    releases: Url,
    current: &Version,
    wants_beta: bool,
) -> Result<Option<Found>, AppError> {
    let answer = client()?.get(releases).send().await;
    let answer = answer.and_then(reqwest::Response::error_for_status);
    let list: Vec<Release> = answer
        .map_err(unreachable)?
        .json()
        .await
        .map_err(unreachable)?;
    let Some(release) = newest(list, current, wants_beta) else {
        return Ok(None);
    };
    let Some(manifest) = release.manifest() else {
        return Ok(None);
    };
    let updater = updater
        .configure_client(careful)
        .timeout(PATIENCE)
        .endpoints(vec![manifest.browser_download_url.clone()])
        .and_then(UpdaterBuilder::build)
        .map_err(meaning)?;
    let update = match updater.check().await {
        Ok(Some(update)) => update,
        Ok(None) => return Ok(None),
        Err(Error::TargetNotFound(_) | Error::TargetsNotFound(_)) => {
            log::info!("{} is not for this system", release.tag_name);
            return Ok(None);
        }
        Err(error) => return Err(meaning(error)),
    };
    if release.version() != Version::parse(&update.version).ok() {
        return Err(not_genuine("the release has another version"));
    }
    let file = release
        .assets
        .iter()
        .find(|asset| asset.browser_download_url == update.download_url);
    let size = file
        .ok_or_else(|| not_genuine("the file is not in the release"))?
        .size;
    let changes = update.raw_json.get("changes").cloned().unwrap_or_default();
    Ok(Some(Found {
        news: News {
            version: update.version.clone(),
            size,
            published_at: release.published_at,
            changes: serde_json::from_value(changes).unwrap_or_default(),
        },
        update,
    }))
}

fn not_genuine(reason: &str) -> AppError {
    AppError::UpdateNotVerified(reason.to_owned())
}

/// Sorts the errors of the updater by what the person can do about them.
fn meaning(error: Error) -> AppError {
    let text = error.to_string();
    match error {
        Error::Reqwest(_)
        | Error::Network(_)
        | Error::ReleaseNotFound
        | Error::Serialization(_) => AppError::UpdateUnreachable(text),
        Error::Minisign(_)
        | Error::Base64(_)
        | Error::SignatureUtf8(_)
        | Error::SignedVersionMismatch { .. }
        | Error::MissingSignedVersion => AppError::UpdateNotVerified(text),
        _ => AppError::UpdateNotInstalled(text),
    }
}

/// Ends the download that is running.
type Stop = Box<dyn Fn() + Send>;

#[derive(Default)]
struct State {
    found: Option<Found>,
    stop: Option<Stop>,
    /// The new version after its signature was checked. The system removes this file when the app ends.
    package: Option<File>,
}

/// The update that this copy of the app is working on.
#[derive(Default)]
pub struct Updates(Mutex<State>);

impl std::fmt::Debug for Updates {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_tuple("Updates").field(&self.state().found).finish()
    }
}

impl Updates {
    fn state(&self) -> MutexGuard<'_, State> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// Remembers what [`find`] gave. A version that is downloaded already stays as it is.
    pub fn set_found(&self, found: Option<Found>) {
        let mut state = self.state();
        let version = |found: &Option<Found>| found.as_ref().map(|it| it.news.version.clone());
        if version(&state.found) != version(&found) {
            state.package = None;
            if let Some(stop) = state.stop.take() {
                stop();
            }
        }
        state.found = found;
    }

    /// Downloads the version that was found and checks its signature. `on_progress` gets the number of
    /// bytes; when all are there the signature is being checked. Returns false when it was stopped.
    ///
    /// # Errors
    ///
    /// `UPDATE_UNREACHABLE` when the download breaks off, `UPDATE_NOT_VERIFIED` when the signature is not
    /// right, `UPDATE_NOT_INSTALLED` when the disk is full. Nothing of the download is kept then.
    pub async fn download(
        &self,
        on_progress: impl Fn(u64) + Send + Sync + 'static,
    ) -> Result<bool, AppError> {
        let (task, size) = {
            let mut state = self.state();
            let found = state.found.clone().ok_or_else(nothing_found)?;
            if let Some(stop) = state.stop.take() {
                stop();
            }
            state.package = None;
            let size = found.news.size;
            let task = tauri::async_runtime::spawn(async move {
                let mut received = 0;
                let on_part = |length, _| {
                    received += length as u64;
                    on_progress(received.min(size));
                };
                found.update.download(on_part, || {}).await
            });
            let handle = task.inner().abort_handle();
            state.stop = Some(Box::new(move || handle.abort()));
            (task, size)
        };
        let Ok(result) = task.await else {
            return Ok(false);
        };
        let bytes = result.map_err(meaning)?;
        if bytes.len() as u64 != size {
            return Err(not_genuine("the file has another size"));
        }
        let package =
            keep(&bytes).map_err(|error| AppError::UpdateNotInstalled(error.kind().to_string()))?;
        let mut state = self.state();
        state.stop = None;
        state.package = Some(package);
        Ok(true)
    }

    /// Stops the download, if there is one.
    pub fn stop(&self) {
        if let Some(stop) = self.state().stop.take() {
            stop();
        }
    }

    /// Puts the downloaded version in the place of this one, after checking its signature again. On
    /// Windows this ends the app. On macOS the new version runs from the next start on.
    ///
    /// # Errors
    ///
    /// `UPDATE_NOT_INSTALLED` when it does not work, `UPDATE_NOT_VERIFIED` when the file was changed since
    /// the download. The old version is still there then.
    pub fn install(&self) -> Result<(), AppError> {
        let mut state = self.state();
        let found = state.found.clone().ok_or_else(nothing_found)?;
        let package = state.package.as_mut().ok_or_else(nothing_found)?;
        let mut bytes = Vec::new();
        package
            .seek(SeekFrom::Start(0))
            .and_then(|_| package.read_to_end(&mut bytes))
            .map_err(|error| AppError::UpdateNotInstalled(error.kind().to_string()))?;
        found.update.install(bytes).map_err(meaning)
    }
}

fn nothing_found() -> AppError {
    AppError::Internal("there is no update to install".into())
}

fn keep(bytes: &[u8]) -> std::io::Result<File> {
    let mut file = tempfile::tempfile()?;
    file.write_all(bytes)?;
    Ok(file)
}

/// Tells if the app with this program can be replaced. macOS runs a new download from a copy that cannot
/// be changed until it is moved to Applications, and so does an app that is started from its disk image.
pub fn can_be_replaced(program: &Path) -> bool {
    // Without the right to write macOS asks for a password, so only this error counts.
    let Some(folder) = program
        .ancestors()
        .find(|path| path.extension().is_some_and(|extension| extension == "app"))
    else {
        return true;
    };
    let Some(folder) = folder.parent() else {
        return true;
    };
    !matches!(tempfile::tempfile_in(folder), Err(error) if error.kind() == std::io::ErrorKind::ReadOnlyFilesystem)
}

#[cfg(test)]
mod tests {
    use time::macros::datetime;

    use super::*;

    const NOW: OffsetDateTime = datetime!(2026-12-25 12:00 UTC);

    fn version(text: &str) -> Version {
        Version::parse(text).unwrap()
    }

    fn release(tag: &str, file: &str, is_draft: bool) -> Release {
        serde_json::from_value(serde_json::json!({
            "tag_name": tag,
            "draft": is_draft,
            "prerelease": true,
            "published_at": null,
            "assets": [{ "name": file, "size": 1, "browser_download_url": "https://example.com/a" }],
        }))
        .unwrap()
    }

    #[test]
    fn picks_the_newest_version_that_can_be_installed() {
        let pick = |current: &str, wants_beta| {
            let releases = vec![
                release("v0.2.0", "update.json", false),
                release("v0.10.0", "update.json", false),
                release("v0.9.0", "update.json", false),
                release("v0.11.0-beta.1", "update.json", false),
                release("v0.12.0", "SHA256SUMS.txt", false),
                release("v0.13.0", "update.json", true),
                release("nightly", "update.json", false),
            ];
            newest(releases, &version(current), wants_beta).map(|release| release.tag_name)
        };
        assert_eq!(pick("0.2.0", false).as_deref(), Some("v0.10.0"));
        assert_eq!(pick("0.2.0", true).as_deref(), Some("v0.11.0-beta.1"));
        assert_eq!(pick("0.10.0", false), None);
        assert_eq!(pick("0.11.0", true), None);
    }

    #[test]
    fn asks_once_a_day() {
        let mut record = Record::default();
        assert!(record.is_due(NOW));
        record.note_answer(Err(&AppError::UpdateUnreachable("500".into())), NOW);
        assert_eq!(record.checked_at, None);
        assert!(!record.is_due(NOW + time::Duration::hours(23)));
        assert!(record.is_due(NOW + time::Duration::hours(24)));
        assert!(record.is_due(NOW - time::Duration::hours(1)));
        record.note_answer(Ok(Some("0.4.0")), NOW);
        assert_eq!(record.checked_at.as_deref(), Some("2026-12-25T12:00:00Z"));
        assert_eq!(record.found.as_deref(), Some("0.4.0"));
    }

    #[test]
    fn writes_down_every_version_once() {
        let mut record = Record {
            found: Some("0.4.0".into()),
            ..Record::default()
        };
        assert!(record.note_version(&version("0.3.0"), NOW));
        assert!(!record.note_version(&version("0.3.0"), NOW));
        assert_eq!(record.found.as_deref(), Some("0.4.0"));
        assert!(record.note_version(&version("0.4.0"), NOW));
        assert_eq!(record.found, None);
        let versions: Vec<_> = record.history.iter().map(|it| &it.version).collect();
        assert_eq!(versions, ["0.4.0", "0.3.0"]);
    }

    #[test]
    fn an_app_in_a_folder_can_be_replaced() {
        let folder = tempfile::tempdir().unwrap();
        let program = folder.path().join("PhReader.app/Contents/MacOS/ph-reader");
        assert!(can_be_replaced(&program));
        assert!(can_be_replaced(Path::new(
            "/nowhere/PhReader.app/Contents/a"
        )));
        assert!(can_be_replaced(Path::new("ph-reader")));
    }
}
