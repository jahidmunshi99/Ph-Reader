//! The helper program that reads and writes PDF files for Ph Reader. It runs beside the app, so that
//! a damaged document can stop only this program. See `ph_reader_lib::helper`.

// Without this, Windows opens a console window next to the app.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::process::ExitCode;

fn main() -> ExitCode {
    match ph_reader_lib::helper::serve(std::io::stdin().lock(), std::io::stdout().lock()) {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("The helper cannot answer: {error}");
            ExitCode::FAILURE
        }
    }
}
