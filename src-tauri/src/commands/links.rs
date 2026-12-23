//! Opens links of a document in the person's own browser or mail program.

use tauri::Url;
use tauri_plugin_opener::open_url;

use crate::errors::AppError;

/// Opens an address outside the app. The interface asks the person first.
///
/// # Errors
///
/// `LINK_NOT_ALLOWED` when it is not a web or mail address, for example a file or a program;
/// `INTERNAL` when the system has nothing to open it with.
#[tauri::command(async)]
pub fn open_link(url: &str) -> Result<(), AppError> {
    let url = allowed(url).ok_or(AppError::LinkNotAllowed)?;
    open_url(url, None::<&str>).map_err(|_| AppError::Internal("no program for the link".into()))
}

/// Reads an address and keeps it only when it is for the web or for mail.
fn allowed(url: &str) -> Option<Url> {
    let url = Url::parse(url).ok()?;
    matches!(url.scheme(), "https" | "http" | "mailto").then_some(url)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn opens_only_web_and_mail_addresses() {
        for good in [
            "https://example.com/a?b#c",
            "http://example.com",
            "mailto:a@example.com",
        ] {
            assert!(allowed(good).is_some(), "{good}");
        }
        for bad in [
            "file:///etc/passwd",
            "javascript:alert(1)",
            "C:\\Windows\\System32\\calc.exe",
            "\\\\server\\share",
            "ms-msdt:/id",
            "example.com",
            "--help",
            "",
        ] {
            assert!(allowed(bad).is_none(), "{bad}");
        }
    }
}
