//! Checks the digital signatures of a document.

use tauri::State;

use crate::documents::Documents;
use crate::errors::AppError;
use crate::helper::Helper;
use crate::helper::signatures::Signatures;

/// Checks all signatures of a document as it was opened. The password is needed for a protected
/// document and not kept. Nothing is asked on the internet.
///
/// # Errors
///
/// As [`Documents::signatures`].
#[tauri::command(async)]
pub fn read_signatures(
    documents: State<'_, Documents>,
    helper: State<'_, Helper>,
    id: u32,
    password: Option<String>,
) -> Result<Signatures, AppError> {
    documents
        .signatures(&helper, id, password)
        .inspect_err(|error| log::error!("The signatures cannot be read: {error}"))
}
