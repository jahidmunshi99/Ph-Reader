//! Finds, downloads and installs updates from a server on this computer that answers as GitHub does.
//! The signatures were made with a key that was thrown away afterwards.

// A failed step is a failed test.
#![allow(clippy::unwrap_used)]

use std::collections::HashMap;
use std::io::{BufRead, BufReader, Write};
use std::net::TcpListener;
use std::path::Path;
use std::sync::{Arc, Mutex};
use std::time::Duration;

use ph_reader_lib::errors::AppError;
use ph_reader_lib::updates::{Found, Updates, find};
use semver::Version;
use serde_json::json;
use tauri::async_runtime::block_on;
use tauri::test::{MockRuntime, mock_builder, mock_context, noop_assets};
use tauri::{App, Url};
use tauri_plugin_updater::UpdaterExt;

const KEY: &str = include_str!("../../tests/fixtures/updates/public-key.txt");
const PACKAGE: &[u8] = include_bytes!("../../tests/fixtures/updates/package.bin");
const SIGNATURE: &str = include_str!("../../tests/fixtures/updates/package.sig");
const OTHER_VERSION: &str = include_str!("../../tests/fixtures/updates/package-other-version.sig");
const OTHER_KEY: &str = include_str!("../../tests/fixtures/updates/package-other-key.sig");

/// Files by their address, and a pause before the second half of `/package`.
struct Server {
    address: String,
    files: Arc<Mutex<HashMap<String, Vec<u8>>>>,
}

impl Server {
    fn start(pause: Duration) -> Self {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let address = format!("http://{}", listener.local_addr().unwrap());
        let files = Arc::new(Mutex::new(HashMap::<String, Vec<u8>>::new()));
        let known = files.clone();
        std::thread::spawn(move || {
            for stream in listener.incoming() {
                let mut stream = stream.unwrap();
                let mut lines = BufReader::new(stream.try_clone().unwrap()).lines();
                let request = lines.next().unwrap().unwrap();
                while lines.next().is_some_and(|line| !line.unwrap().is_empty()) {}
                let path = request.split(' ').nth(1).unwrap().to_owned();
                let Some(body) = known.lock().unwrap().get(&path).cloned() else {
                    let _ = stream.write_all(
                        b"HTTP/1.1 404 Gone\r\nContent-Length: 0\r\nConnection: close\r\n\r\n",
                    );
                    continue;
                };
                let head = format!(
                    "HTTP/1.1 200 OK\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
                    body.len()
                );
                let (first, second) = body.split_at(body.len() / 2);
                // The other side can be gone by now.
                let _ = stream
                    .write_all(head.as_bytes())
                    .and_then(|()| stream.write_all(first));
                if path == "/package" {
                    std::thread::sleep(pause);
                }
                let _ = stream.write_all(second);
            }
        });
        Self { address, files }
    }

    fn put(&self, path: &str, body: impl Into<Vec<u8>>) {
        self.files.lock().unwrap().insert(path.into(), body.into());
    }

    fn url(&self, path: &str) -> Url {
        format!("{}{path}", self.address).parse().unwrap()
    }

    /// Publishes a version with one package for every system.
    fn publish(&self, tag: &str, version: &str, package: &[u8], signature: &str) {
        let file = json!({ "url": self.url("/package"), "signature": signature.trim() });
        let systems = [
            "linux-x86_64",
            "linux-aarch64",
            "windows-x86_64",
            "darwin-x86_64",
            "darwin-aarch64",
        ];
        let platforms: HashMap<_, _> = systems.iter().map(|system| (system, &file)).collect();
        let manifest = json!({
            "version": version,
            "changes": { "new": ["A new thing"], "fixed": [] },
            "platforms": platforms,
        });
        self.put("/package", package);
        self.put("/update.json", manifest.to_string());
        self.put("/releases", json!([{
            "tag_name": tag,
            "draft": false,
            "published_at": "2026-12-25T12:00:00Z",
            "assets": [
                { "name": "update.json", "size": 1, "browser_download_url": self.url("/update.json") },
                { "name": "package", "size": package.len(), "browser_download_url": self.url("/package") },
            ],
        }]).to_string());
    }
}

fn app() -> App<MockRuntime> {
    let mut context = mock_context(noop_assets());
    let settings = json!({ "endpoints": [], "pubkey": KEY, "requireSignedVersion": true });
    context
        .config_mut()
        .plugins
        .0
        .insert("updater".into(), settings);
    mock_builder()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .build(context)
        .unwrap()
}

/// Looks for an update of an app with this program.
fn look(server: &Server, program: &Path) -> Result<Option<Found>, AppError> {
    let updater = app().updater_builder().executable_path(program);
    block_on(find(
        updater,
        server.url("/releases"),
        &Version::new(0, 3, 0),
        false,
    ))
}

/// Looks for an update and downloads it.
fn download(server: &Server, program: &Path) -> (Updates, Result<bool, AppError>) {
    let updates = Updates::default();
    updates.set_found(look(server, program).unwrap());
    let result = block_on(updates.download(|_| {}));
    (updates, result)
}

/// A program in a folder as each system has it.
fn program(folder: &Path) -> std::path::PathBuf {
    let program = folder.join("Test.app/Contents/MacOS/test");
    std::fs::create_dir_all(program.parent().unwrap()).unwrap();
    std::fs::write(&program, "old version").unwrap();
    program
}

#[test]
fn tells_what_is_new() {
    let server = Server::start(Duration::ZERO);
    server.publish("v9.9.9", "9.9.9", PACKAGE, SIGNATURE);
    let folder = tempfile::tempdir().unwrap();
    let news = look(&server, &program(folder.path()))
        .unwrap()
        .unwrap()
        .news;
    assert_eq!(news.version, "9.9.9");
    assert_eq!(news.size, PACKAGE.len() as u64);
    assert_eq!(news.published_at.as_deref(), Some("2026-12-25T12:00:00Z"));
    assert_eq!(news.changes.new, ["A new thing"]);
}

#[test]
fn downloads_with_progress_and_installs() {
    let folder = tempfile::tempdir().unwrap();
    let program = program(folder.path());
    let server = Server::start(Duration::from_millis(100));
    let (package, signature): (&[u8], _) = if cfg!(target_os = "macos") {
        (
            include_bytes!("../../tests/fixtures/updates/app.tar.gz"),
            include_str!("../../tests/fixtures/updates/app.sig"),
        )
    } else {
        (PACKAGE, SIGNATURE)
    };
    server.publish("v9.9.9", "9.9.9", package, signature);
    let updates = Updates::default();
    updates.set_found(look(&server, &program).unwrap());
    let seen = Arc::new(Mutex::new(Vec::new()));
    let steps = seen.clone();
    let is_complete = block_on(updates.download(move |sum| steps.lock().unwrap().push(sum)));
    assert!(is_complete.unwrap());
    let seen = seen.lock().unwrap();
    assert!(seen.is_sorted() && seen.len() > 1, "{seen:?}");
    assert_eq!(seen.last(), Some(&(package.len() as u64)));
    // On Windows this would run the package and end the test.
    if cfg!(target_os = "macos") {
        updates.install().unwrap();
        assert_eq!(std::fs::read_to_string(&program).unwrap(), "new version\n");
    } else if cfg!(target_os = "linux") {
        updates.install().unwrap();
        assert_eq!(std::fs::read(&program).unwrap(), PACKAGE);
    }
}

#[test]
fn refuses_what_is_not_signed_for_this_version() {
    let folder = tempfile::tempdir().unwrap();
    let program = program(folder.path());
    let mut changed = PACKAGE.to_vec();
    changed[20] ^= 1;
    for (what, package, signature) in [
        ("a changed file", changed.as_slice(), SIGNATURE),
        ("an older version", PACKAGE, OTHER_VERSION),
        ("another key", PACKAGE, OTHER_KEY),
        ("no signature", PACKAGE, ""),
    ] {
        let server = Server::start(Duration::ZERO);
        server.publish("v9.9.9", "9.9.9", package, signature);
        let (updates, result) = download(&server, &program);
        assert!(
            matches!(result, Err(AppError::UpdateNotVerified(_))),
            "{what}: {result:?}"
        );
        updates.install().unwrap_err();
        assert_eq!(
            std::fs::read_to_string(&program).unwrap(),
            "old version",
            "{what}"
        );
    }
}

#[test]
fn refuses_files_that_do_not_belong_together() {
    let folder = tempfile::tempdir().unwrap();
    let program = program(folder.path());
    let server = Server::start(Duration::ZERO);
    server.publish("v9.9.8", "9.9.9", PACKAGE, SIGNATURE);
    let result = look(&server, &program);
    assert!(
        matches!(result, Err(AppError::UpdateNotVerified(_))),
        "{result:?}"
    );

    server.publish("v9.9.9", "9.9.9", PACKAGE, SIGNATURE);
    let elsewhere =
        String::from_utf8(server.files.lock().unwrap()["/update.json"].clone()).unwrap();
    server.put("/update.json", elsewhere.replace("/package", "/elsewhere"));
    let result = look(&server, &program);
    assert!(
        matches!(result, Err(AppError::UpdateNotVerified(_))),
        "{result:?}"
    );
}

#[test]
fn a_release_for_other_systems_is_no_update() {
    let folder = tempfile::tempdir().unwrap();
    let server = Server::start(Duration::ZERO);
    server.publish("v9.9.9", "9.9.9", PACKAGE, SIGNATURE);
    server.put("/update.json", r#"{ "version": "9.9.9", "platforms": {} }"#);
    assert!(look(&server, &program(folder.path())).unwrap().is_none());
}

#[test]
fn says_when_there_is_no_answer() {
    let folder = tempfile::tempdir().unwrap();
    let program = program(folder.path());
    let server = Server::start(Duration::ZERO);
    let result = look(&server, &program);
    assert!(
        matches!(result, Err(AppError::UpdateUnreachable(_))),
        "{result:?}"
    );
    server.put("/releases", "<html>Sign in to this network</html>");
    let result = look(&server, &program);
    assert!(
        matches!(result, Err(AppError::UpdateUnreachable(_))),
        "{result:?}"
    );

    server.publish("v9.9.9", "9.9.9", PACKAGE, SIGNATURE);
    let updates = Updates::default();
    updates.set_found(look(&server, &program).unwrap());
    server.files.lock().unwrap().remove("/package");
    let result = block_on(updates.download(|_| {}));
    assert!(
        matches!(result, Err(AppError::UpdateUnreachable(_))),
        "{result:?}"
    );
}

#[test]
fn a_download_can_be_stopped_and_started_again() {
    let folder = tempfile::tempdir().unwrap();
    let server = Server::start(Duration::from_secs(2));
    server.publish("v9.9.9", "9.9.9", PACKAGE, SIGNATURE);
    let updates = Updates::default();
    updates.set_found(look(&server, &program(folder.path())).unwrap());
    std::thread::scope(|scope| {
        let download = scope.spawn(|| block_on(updates.download(|_| {})));
        std::thread::sleep(Duration::from_millis(500));
        updates.stop();
        assert!(!download.join().unwrap().unwrap());
    });
    updates.install().unwrap_err();
    assert!(block_on(updates.download(|_| {})).unwrap());
}
