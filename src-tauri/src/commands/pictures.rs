//! Reads pictures that the person chooses, and keeps them for the pages of a document.

use serde::Deserialize;
use std::fs;
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::{Runtime, State, Window};
use tauri_plugin_dialog::DialogExt;

use crate::documents::Documents;
use crate::errors::AppError;
use crate::helper::Picture;

/// Header that says what the picture is, as JSON.
const ABOUT_HEADER: &str = "picture";
/// What a JPEG file begins with.
const JPEG: &[u8] = &[0xff, 0xd8, 0xff];
/// The largest side in pixels.
const LONGEST_SIDE: u32 = 20_000;

/// Kinds of files that every web view can read.
pub(super) const ENDINGS: &[&str] = &["png", "jpg", "jpeg", "webp", "gif", "bmp"];
/// The largest file that is read, 100 MB.
const LARGEST_FILE: u64 = 100_000_000;

/// Shows the file dialog for pictures and gives the bytes of the chosen file, or nothing when the
/// person cancels. The interface checks if it is a picture.
///
/// # Errors
///
/// `FILE_UNREADABLE` when it is too large or cannot be read.
#[tauri::command(async)]
pub fn pick_picture<R: Runtime>(window: Window<R>) -> Result<Response, AppError> {
    let dialog = window
        .dialog()
        .file()
        .add_filter("PNG, JPEG, WebP, GIF, BMP", ENDINGS);
    // The dialog belongs to the window, except on Linux, where only tests run.
    #[cfg(any(windows, target_os = "macos"))]
    let dialog = dialog.set_parent(&window);
    let chosen = dialog.blocking_pick_file();
    let Some(path) = chosen.and_then(|file| file.into_path().ok()) else {
        return Ok(Response::new(Vec::new()));
    };
    let unreadable = |error: std::io::Error| AppError::FileUnreadable(error.kind().to_string());
    if fs::metadata(&path).map_err(unreadable)?.len() > LARGEST_FILE {
        return Err(AppError::FileUnreadable("the picture is too large".into()));
    }
    fs::read(path).map(Response::new).map_err(unreadable)
}

/// What the interface says about a picture.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct About {
    /// The document.
    document: u32,
    /// The name that objects use for it.
    id: String,
    width: u32,
    height: u32,
    is_jpeg: bool,
    is_gray: bool,
    /// How many bytes at the end of the body say how much of each pixel is seen.
    alpha: usize,
}

/// Keeps a picture until its document is closed. The body of the request is its data, then its
/// alpha channel, see [`Picture`].
///
/// # Errors
///
/// `INTERNAL` when the request is wrong, the document is not open or the disk is full.
#[tauri::command(async)]
pub fn add_picture(documents: State<'_, Documents>, request: Request<'_>) -> Result<(), AppError> {
    let InvokeBody::Raw(content) = request.body() else {
        return Err(wrong());
    };
    let about = request.headers().get(ABOUT_HEADER);
    let about = about.and_then(|value| serde_json::from_slice(value.as_bytes()).ok());
    let about: About = about.ok_or_else(wrong)?;
    let (data, alpha) = check(&about, content).ok_or_else(wrong)?;
    let picture = Picture {
        id: about.id,
        width: about.width,
        height: about.height,
        is_jpeg: about.is_jpeg,
        is_gray: about.is_gray,
        data: "".into(),
        alpha: None,
    };
    documents.add_picture(about.document, picture, data, alpha)
}

fn wrong() -> AppError {
    AppError::Internal("the picture is not complete".into())
}

/// Splits the body into the data and the alpha channel, when all of it can be true.
fn check<'a>(about: &About, content: &'a [u8]) -> Option<(&'a [u8], Option<&'a [u8]>)> {
    let (data, alpha) = content.split_at_checked(content.len().checked_sub(about.alpha)?)?;
    let sides = 1..=LONGEST_SIDE;
    let is_right = !about.id.is_empty()
        && !data.is_empty()
        && sides.contains(&about.width)
        && sides.contains(&about.height)
        && about.is_jpeg == data.starts_with(JPEG);
    is_right.then_some((data, (!alpha.is_empty()).then_some(alpha)))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn about(is_jpeg: bool, alpha: usize) -> About {
        About {
            document: 1,
            id: "a".into(),
            width: 2,
            height: 1,
            is_jpeg,
            is_gray: false,
            alpha,
        }
    }

    #[test]
    fn takes_only_what_can_be_a_picture() {
        let (data, alpha) = check(&about(false, 2), b"xyzab").unwrap();
        assert_eq!((data, alpha), (&b"xyz"[..], Some(&b"ab"[..])));
        let (_, alpha) = check(&about(true, 0), b"\xff\xd8\xff\xe0").unwrap();
        assert_eq!(alpha, None);

        assert!(check(&about(true, 0), b"GIF89a").is_none());
        assert!(check(&about(false, 5), b"xyzab").is_none());
        assert!(check(&about(false, 6), b"xyzab").is_none());
        let too_wide = About {
            width: LONGEST_SIDE + 1,
            ..about(false, 0)
        };
        assert!(check(&too_wide, b"xyz").is_none());
    }
}
