//! Keeps to one window on Windows: when the app is started again, for example by a double-click on a
//! PDF file, the running app opens the files and the new copy ends. macOS does this by itself.

use std::path::Path;
use std::process::Command;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

use tauri::Runtime;

use crate::commands::documents::{files_in, hand_over};

/// Option for a copy that must not look for a running app.
const OWN_WINDOW: &str = "--own-window";

/// How long a running app may take to answer. The plugin gives up after ten seconds and ends this copy
/// without opening anything, so this must be shorter.
const PATIENCE: Duration = Duration::from_secs(5);

/// Makes the app give its files to a running one and end. A running app that hangs does not answer;
/// then a copy with a window of its own is started, so that the person can always open a file.
pub fn use_one_window<R: Runtime>(builder: tauri::Builder<R>) -> tauri::Builder<R> {
    if std::env::args_os().any(|argument| argument == OWN_WINDOW) {
        return builder;
    }
    let is_first = Arc::new(AtomicBool::new(false));
    let watched = Arc::clone(&is_first);
    std::thread::spawn(move || {
        std::thread::sleep(PATIENCE);
        if !watched.load(Ordering::Relaxed) {
            start_own_window();
        }
    });
    let one = tauri_plugin_single_instance::init(|app, arguments, folder| {
        let files = files_in(arguments.into_iter().skip(1).map(Into::into));
        // A path can be relative to the folder of the other copy.
        let folder = Path::new(&folder);
        hand_over(app, files.iter().map(|file| folder.join(file)).collect());
    });
    // Plugins start in this order, and the one above does not return when another copy runs.
    let after = tauri::plugin::Builder::<R>::new("first-copy")
        .setup(move |_, _| {
            is_first.store(true, Ordering::Relaxed);
            Ok(())
        })
        .build();
    builder.plugin(one).plugin(after)
}

/// Starts the app with the same files and without looking for a running one, and ends this copy. When
/// that is not possible this copy goes on waiting.
fn start_own_window() {
    let started = std::env::current_exe().and_then(|program| {
        Command::new(program)
            .args(std::env::args_os().skip(1))
            .arg(OWN_WINDOW)
            .spawn()
    });
    if started.is_ok() {
        std::process::exit(0);
    }
}
