//! Keeps to one window on Windows: when the app is started again, for example by a double-click on a
//! PDF file, the running app opens the files and the new copy ends. macOS does this by itself.

use std::ffi::OsString;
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

/// Option for a copy that asks a running app again, with how often that was done.
const ASKED: &str = "--asked=";

/// How often a running app is asked. One that is still starting answers only when it is ready, which
/// takes a while on a slow computer when several files are opened at once.
const MOST_ASKED: u32 = 4;

/// Makes the app give its files to a running one and end. A running app that hangs does not answer, also
/// when it is asked again; then a copy with a window of its own is started, so that the person can
/// always open a file.
pub fn use_one_window<R: Runtime>(builder: tauri::Builder<R>) -> tauri::Builder<R> {
    if std::env::args_os().any(|argument| argument == OWN_WINDOW) {
        return builder;
    }
    let is_first = Arc::new(AtomicBool::new(false));
    let watched = Arc::clone(&is_first);
    std::thread::spawn(move || {
        std::thread::sleep(PATIENCE);
        if !watched.load(Ordering::Relaxed) {
            start_again();
        }
    });
    let one = tauri_plugin_single_instance::init(|app, arguments, folder| {
        if arguments.iter().any(|argument| argument.starts_with(ASKED)) {
            log::warn!("A second copy had to ask several times before it was heard");
        }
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

/// Starts the app with the same files, to ask the running one again or with a window of its own, and ends
/// this copy. When that is not possible this copy goes on waiting.
fn start_again() {
    let arguments = next_arguments(std::env::args_os().skip(1));
    let started =
        std::env::current_exe().and_then(|program| Command::new(program).args(arguments).spawn());
    if started.is_ok() {
        std::process::exit(0);
    }
}

/// Gives the arguments for the copy that takes over from one that got no answer.
///
/// The same files are kept. A document that both copies hand over is opened once.
fn next_arguments(arguments: impl Iterator<Item = OsString>) -> Vec<OsString> {
    let mut asked = 1;
    let mut next = Vec::new();
    for argument in arguments {
        match argument.to_str().and_then(|text| text.strip_prefix(ASKED)) {
            Some(count) => asked = count.parse().unwrap_or(MOST_ASKED),
            None => next.push(argument),
        }
    }
    next.push(if asked < MOST_ASKED {
        format!("{ASKED}{}", asked + 1).into()
    } else {
        OWN_WINDOW.into()
    });
    next
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn asks_again_before_it_opens_a_window_of_its_own() {
        let mut arguments: Vec<OsString> = vec!["a b.pdf".into()];
        for count in 2..=MOST_ASKED {
            arguments = next_arguments(arguments.into_iter());
            assert_eq!(
                arguments,
                ["a b.pdf".into(), OsString::from(format!("{ASKED}{count}"))]
            );
        }
        arguments = next_arguments(arguments.into_iter());
        assert_eq!(arguments, ["a b.pdf", OWN_WINDOW]);
        assert_eq!(files_in(arguments.into_iter()), [Path::new("a b.pdf")]);
    }
}
