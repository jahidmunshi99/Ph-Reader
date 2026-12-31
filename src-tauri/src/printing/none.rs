//! Stands in where the app does not talk to printers itself: on macOS the print window of the system
//! does that.

use super::{Abilities, Printer, Sheet, Ticket};
use crate::errors::AppError;

pub(super) fn printers() -> Result<Vec<Printer>, AppError> {
    Err(not_here())
}

pub(super) fn abilities(_printer: &str, _paper: Option<i16>) -> Result<Abilities, AppError> {
    Err(not_here())
}

/// A job that can never exist.
pub(super) enum Job {}

impl Job {
    pub(super) fn start(_ticket: &Ticket) -> Result<Option<Self>, AppError> {
        Err(not_here())
    }

    pub(super) fn print(&mut self, _sheet: &Sheet) -> Result<(), AppError> {
        match *self {}
    }

    pub(super) fn finish(self) -> Result<(), AppError> {
        match self {}
    }
}

fn not_here() -> AppError {
    AppError::PrinterFailed("only the print window of the system prints here".into())
}
