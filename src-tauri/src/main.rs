//! Starts Ph Reader. Everything else is in the library, where it can be tested.

// Without this, Windows opens a console window next to the app.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::process::ExitCode;

fn main() -> ExitCode {
    match ph_reader_lib::run() {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("Ph Reader could not start: {error}");
            ExitCode::FAILURE
        }
    }
}
