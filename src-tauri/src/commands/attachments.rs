//! Saves files that are attached to a document. They are never opened by the app.

use std::io::Write;
use std::path::Path;

use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, Runtime, State};
use tauri_plugin_dialog::DialogExt;

use crate::documents::Documents;
use crate::errors::AppError;

/// Header with the suggested name, percent-encoded because a header holds only ASCII.
const NAME_HEADER: &str = "file-name";

/// Asks where to save an attachment and writes it there. The body of the request is the content.
///
/// Returns false when the person cancels.
///
/// # Errors
///
/// `FILE_NOT_SAVED` when it cannot be written or the chosen file is a document that is open; what
/// was there before stays. `INTERNAL` when the request is wrong.
#[tauri::command(async)]
pub fn save_attachment<R: Runtime>(
    app: AppHandle<R>,
    documents: State<'_, Documents>,
    request: Request<'_>,
) -> Result<bool, AppError> {
    let InvokeBody::Raw(content) = request.body() else {
        return Err(AppError::Internal("the attachment has no content".into()));
    };
    let name = request
        .headers()
        .get(NAME_HEADER)
        .and_then(|value| value.to_str().ok())
        .map(suggested_name)
        .unwrap_or_default();
    let chosen = app.dialog().file().set_file_name(name).blocking_save_file();
    let Some(path) = chosen.and_then(|file| file.into_path().ok()) else {
        return Ok(false);
    };
    if documents.is_open(&path) {
        return Err(AppError::FileNotSaved("the document is open".into()));
    }
    write(&path, content).map_err(|error| AppError::FileNotSaved(error.kind().to_string()))?;
    Ok(true)
}

/// Writes next to the target first, so that a full disk cannot leave half a file.
pub(super) fn write(path: &Path, content: &[u8]) -> std::io::Result<()> {
    let folder = path.parent().unwrap_or(Path::new("."));
    let mut file = tempfile::NamedTempFile::new_in(folder)?;
    file.write_all(content)?;
    file.as_file().sync_all()?;
    file.persist(path)?;
    Ok(())
}

/// Takes the name out of the header. The document chose it, so it may hold no folder and nothing
/// that a file system understands in another way.
fn suggested_name(encoded: &str) -> String {
    let decoded = percent_encoding::percent_decode_str(encoded).decode_utf8_lossy();
    let name = decoded.rsplit(['/', '\\']).next().unwrap_or_default();
    let clean: String = name
        .chars()
        .filter(|sign| !sign.is_control() && !"<>:\"|?*".contains(*sign))
        // Signs that turn the direction of text can hide the real ending of a name.
        .filter(|sign| !matches!(sign, '\u{200e}' | '\u{200f}' | '\u{202a}'..='\u{202e}' | '\u{2066}'..='\u{2069}'))
        .collect();
    let clean = clean.trim_matches(['.', ' ']);
    if clean.is_empty() {
        "attachment".into()
    } else {
        clean.into()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_document_cannot_choose_a_folder_or_hide_the_ending() {
        let names = [
            ("report%20a.xlsx", "report a.xlsx"),
            ("%E0%A6%95.pdf", "ক.pdf"),
            ("..%2F..%2F.bashrc", "bashrc"),
            ("C%3A%5CWindows%5Cx.dll", "x.dll"),
            ("invoice%E2%80%AEfdp.exe", "invoicefdp.exe"),
            ("a%3Ab%0A.txt", "ab.txt"),
            ("..", "attachment"),
            ("", "attachment"),
        ];
        for (given, expected) in names {
            assert_eq!(suggested_name(given), expected);
        }
    }

    #[test]
    fn writes_all_or_nothing() {
        let folder = tempfile::tempdir().unwrap();
        let path = folder.path().join("a.txt");
        write(&path, b"old").unwrap();
        write(&path, b"new").unwrap();
        assert_eq!(std::fs::read(&path).unwrap(), b"new");
        write(&folder.path().join("missing/a.txt"), b"x").unwrap_err();
        assert_eq!(std::fs::read_dir(folder.path()).unwrap().count(), 1);
    }
}
