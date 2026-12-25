//! Errors that cross to the interface. The code is stable and chooses the text the user sees; the
//! message is technical detail for logs and must not contain document text or personal paths.

use std::io::ErrorKind;

use serde::ser::{Serialize, SerializeStruct, Serializer};

/// A failure a command can return.
#[derive(Debug, thiserror::Error)]
pub enum AppError {
    /// Something the user cannot fix, such as a broken assumption in the app.
    #[error("{0}")]
    Internal(String),
    /// The file is not there, for example because it was moved.
    #[error("the file is not there")]
    FileNotFound,
    /// The system does not let the app read the file.
    #[error("the file may not be read")]
    PermissionDenied,
    /// The file cannot be read for another reason, for example a disk that was taken out.
    #[error("the file cannot be read: {0}")]
    FileUnreadable(String),
    /// A new file could not be written, for example because the disk is full.
    #[error("the file cannot be written: {0}")]
    FileNotSaved(String),
    /// The disk does not have the space for a new file.
    #[error("the disk has {free} bytes free and about {needed} are needed")]
    DiskFull {
        /// Free bytes.
        free: u64,
        /// About how many bytes the file needs.
        needed: u64,
    },
    /// The file was changed by another program after it was opened here.
    #[error("the file was changed by another program")]
    FileChanged,
    /// The PDF can be shown but not changed.
    #[error("the PDF cannot be changed: {0}")]
    PdfNotEditable(String),
    /// The helper program is missing, crashed or took too long.
    #[error("the helper failed: {0}")]
    EngineFailed(String),
    /// A file was written but does not hold what it should, so it was thrown away.
    #[error("the new file is not right: {0}")]
    OutputNotValid(String),
    /// LibreOffice is not on this computer, or not where it was.
    #[error("LibreOffice was not found")]
    OfficeNotFound,
    /// LibreOffice did not make a PDF.
    #[error("LibreOffice failed: {0}")]
    OfficeFailed(String),
    /// The printer is gone, or it or its driver does not do what it should.
    #[error("the printer failed: {0}")]
    PrinterFailed(String),
    /// The address of a link is of a kind that is never opened.
    #[error("this kind of link is not opened")]
    LinkNotAllowed,
    /// GitHub cannot be reached, or does not answer as it should.
    #[error("GitHub did not answer: {0}")]
    UpdateUnreachable(String),
    /// A downloaded update is not signed by PhReader for the version it claims to be.
    #[error("the update is not genuine: {0}")]
    UpdateNotVerified(String),
    /// The update is good but could not be put in place. The old version stays.
    #[error("the update was not installed: {0}")]
    UpdateNotInstalled(String),
    /// macOS runs the app from a place that cannot be changed, such as the disk image it came in.
    #[error("the app is in a place that cannot be changed")]
    AppNotInstalled,
    /// Another window of the app is open, which an update would end.
    #[error("another copy of the app is running")]
    OtherCopyRunning,
    /// The settings could not be read or written, for example because the disk is full.
    #[error("{0}")]
    Storage(#[from] rusqlite::Error),
}

impl AppError {
    /// Stable code, in step with `NATIVE_CODES` in `src/services/native/call.js`.
    pub fn code(&self) -> &'static str {
        match self {
            Self::Internal(_) => "INTERNAL",
            Self::FileNotFound => "FILE_NOT_FOUND",
            Self::PermissionDenied => "PERMISSION_DENIED",
            Self::FileUnreadable(_) => "FILE_UNREADABLE",
            Self::FileNotSaved(_) => "FILE_NOT_SAVED",
            Self::DiskFull { .. } => "DISK_FULL",
            Self::FileChanged => "FILE_CHANGED",
            Self::PdfNotEditable(_) => "PDF_NOT_EDITABLE",
            Self::EngineFailed(_) => "ENGINE_FAILED",
            Self::OutputNotValid(_) => "OUTPUT_NOT_VALID",
            Self::OfficeNotFound => "OFFICE_NOT_FOUND",
            Self::OfficeFailed(_) => "OFFICE_FAILED",
            Self::PrinterFailed(_) => "PRINTER_FAILED",
            Self::LinkNotAllowed => "LINK_NOT_ALLOWED",
            Self::UpdateUnreachable(_) => "UPDATE_UNREACHABLE",
            Self::UpdateNotVerified(_) => "UPDATE_NOT_VERIFIED",
            Self::UpdateNotInstalled(_) => "UPDATE_NOT_INSTALLED",
            Self::AppNotInstalled => "APP_NOT_INSTALLED",
            Self::OtherCopyRunning => "OTHER_COPY_RUNNING",
            Self::Storage(_) => "STORAGE",
        }
    }
}

/// Keeps only the kind of the error, because its text can hold the path.
impl From<std::io::Error> for AppError {
    fn from(error: std::io::Error) -> Self {
        match error.kind() {
            ErrorKind::NotFound => Self::FileNotFound,
            ErrorKind::PermissionDenied => Self::PermissionDenied,
            kind => Self::FileUnreadable(kind.to_string()),
        }
    }
}

impl Serialize for AppError {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        let space = match self {
            Self::DiskFull { free, needed } => Some([free, needed]),
            _ => None,
        };
        let fields = if space.is_some() { 3 } else { 2 };
        let mut out = serializer.serialize_struct("AppError", fields)?;
        out.serialize_field("code", self.code())?;
        out.serialize_field("message", &self.to_string())?;
        if let Some(space) = space {
            out.serialize_field("space", &space)?;
        }
        out.end()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn crosses_as_code_and_message() {
        let value = serde_json::to_value(AppError::Internal("disk on fire".into())).unwrap();
        assert_eq!(
            value,
            serde_json::json!({ "code": "INTERNAL", "message": "disk on fire" })
        );
        let full = AppError::DiskFull {
            free: 3,
            needed: 12,
        };
        let value = serde_json::to_value(full).unwrap();
        assert_eq!(value["code"], "DISK_FULL");
        assert_eq!(value["space"], serde_json::json!([3, 12]));
    }
}
