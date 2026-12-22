//! Tells the interface which version is running and on what system.

use serde::Serialize;

use crate::errors::AppError;

/// Version and system of the running app.
#[derive(Debug, PartialEq, Eq, Serialize)]
pub struct AppInfo {
    /// Version from `Cargo.toml`, for example `0.1.0`.
    pub version: String,
    /// `macos`, `windows` or `linux`.
    pub os: &'static str,
    /// Processor the app was built for, for example `aarch64`.
    pub arch: &'static str,
}

/// Returns the version and system. Reads nothing from disk and changes nothing.
///
/// # Errors
///
/// Never fails today; it returns a `Result` so that every command has the same shape.
#[tauri::command]
pub fn app_info() -> Result<AppInfo, AppError> {
    Ok(AppInfo {
        version: env!("CARGO_PKG_VERSION").to_owned(),
        os: std::env::consts::OS,
        arch: std::env::consts::ARCH,
    })
}
