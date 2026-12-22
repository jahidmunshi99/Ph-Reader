//! Lets the interface write its problems to the same log as the native side.

/// Longest text that is kept, in characters.
const LONGEST: usize = 2000;

/// Writes a problem of the interface to the log. The text must not contain document text; personal
/// folders are shortened by the log itself.
#[tauri::command]
pub fn log_problem(message: &str) {
    let short: String = message.chars().take(LONGEST).collect();
    log::error!(target: "interface", "{short}");
}
