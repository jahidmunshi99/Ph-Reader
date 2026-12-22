//! THROWAWAY Phase 1A spike, not application code.
//!
//! Opens one window. With `--self-test <folder>` the page runs the checks by
//! itself, writes results.json and pictures to that folder, and closes.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod helper;
mod tools;
mod update;

use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::{json, Value};
use std::{path::PathBuf, sync::Mutex, time::Duration};
use tauri::{ipc::Response, path::BaseDirectory, AppHandle, Manager, State};

struct Spike {
    output: Option<PathBuf>,
    update_test: bool,
    helper: Mutex<helper::Supervisor>,
}

fn plain_name(name: &str) -> Result<&str, String> {
    let safe = !name.starts_with('.') && name.chars().all(|c| c.is_ascii_alphanumeric() || "-_.".contains(c));
    if safe && !name.is_empty() { Ok(name) } else { Err(format!("not a plain file name: {name}")) }
}

fn resource(app: &AppHandle, folder: &str, name: &str) -> Result<PathBuf, String> {
    app.path()
        .resolve(format!("{folder}/{}", plain_name(name)?), BaseDirectory::Resource)
        .map_err(|e| e.to_string())
}

/// The macOS version, so that a tester does not have to look it up. Empty elsewhere.
fn system_version() -> String {
    if !cfg!(target_os = "macos") {
        return String::new();
    }
    std::process::Command::new("/usr/bin/sw_vers")
        .arg("-productVersion")
        .output()
        .map(|out| String::from_utf8_lossy(&out.stdout).trim().to_string())
        .unwrap_or_default()
}

#[tauri::command]
fn environment(app: AppHandle, spike: State<Spike>) -> Value {
    json!({
        "selfTest": spike.output.is_some(),
        "os": std::env::consts::OS,
        "arch": std::env::consts::ARCH,
        "updateTest": spike.update_test,
        "hasUpdate": update::package_folder(&app).is_some(),
        "system": system_version(),
        "webview": tauri::webview_version().unwrap_or_default(),
        "version": app.package_info().version.to_string(),
    })
}

#[tauri::command(async)]
fn fixture(app: AppHandle, name: String) -> Result<Response, String> {
    std::fs::read(resource(&app, "fixtures", &name)?).map(Response::new).map_err(|e| e.to_string())
}

#[tauri::command(async)]
fn written_file(spike: State<Spike>, name: String) -> Result<Response, String> {
    std::fs::read(output_path(&spike, &name)?).map(Response::new).map_err(|e| e.to_string())
}

/// Finds a file by name: a fixture, or with "output:" a file an earlier check wrote.
fn source(app: &AppHandle, spike: &Spike, name: &str) -> Result<PathBuf, String> {
    match name.strip_prefix("output:") {
        Some(name) => output_path(spike, name),
        None => resource(app, "fixtures", name),
    }
}

/// Fixed qpdf jobs. The page cannot pass its own arguments to the program, and
/// passwords go through the input pipe, never the command line, where any other
/// program could read them.
#[tauri::command(async)]
fn qpdf(app: AppHandle, spike: State<Spike>, job: String, from: String, out: String, password: String) -> Result<(), String> {
    let from = source(&app, &spike, &from)?;
    let out = output_path(&spike, &out)?;
    if password.contains(['\r', '\n']) {
        return Err("a password cannot contain a line break".into());
    }
    let (from_text, out_text) = (from.to_string_lossy(), out.to_string_lossy());
    let lines: Vec<&str> = match job.as_str() {
        "check" => vec!["--check", &from_text],
        "merge" => vec!["--empty", "--pages", &from_text, &from_text, "--", &out_text],
        "split" => vec![&from_text, "--pages", ".", "2-3", "--", &out_text],
        "encrypt" => vec!["--encrypt", &password, &password, "256", "--", &from_text, &out_text],
        _ => vec![],
    };
    // qpdf reads the password of an existing file from the first input line.
    let (arguments, input) = if job == "decrypt" {
        (vec!["--password-file=-".into(), "--decrypt".into(), from.clone().into(), out.clone().into()], password)
    } else if lines.is_empty() {
        return Err("unknown job".into());
    } else {
        (vec!["@-".into()], lines.join("\n"))
    };
    tools::run("qpdf", &arguments, &std::env::temp_dir(), input.into_bytes(), Duration::from_secs(30)).map(|_| ())
}

/// Reads the text of a picture that the PDFium helper drew.
#[tauri::command(async)]
fn ocr(app: AppHandle, spike: State<Spike>, picture: String, languages: String) -> Result<String, String> {
    if !matches!(languages.as_str(), "ben" | "eng" | "ben+eng") {
        return Err("unknown language".into());
    }
    let folder = app.path().resource_dir().map_err(|e| e.to_string())?;
    let picture = std::fs::read(output_path(&spike, &picture)?).map_err(|e| e.to_string())?;
    // "-" reads the picture from the pipe, so no copy of the page is left on disk.
    let arguments = ["-".into(), "-".into(), "--tessdata-dir".into(), "tessdata".into(), "-l".into(), languages.into()];
    let text = tools::run("tesseract", &arguments, &folder, picture, Duration::from_secs(60))?;
    String::from_utf8(text).map_err(|e| e.to_string())
}

/// Sends one request to the PDFium helper. The page names files; only this side
/// turns the names into paths.
#[tauri::command(async)]
fn helper(app: AppHandle, spike: State<Spike>, mut request: Value, timeout_ms: u64) -> Result<Value, String> {
    if let Some(name) = request["path"].as_str() {
        request["path"] = json!(source(&app, &spike, name)?);
    }
    if let Some(name) = request["out"].as_str() {
        request["out"] = json!(output_path(&spike, name)?);
    }
    if let Some(name) = request["font"].as_str() {
        request["font"] = json!(resource(&app, "fonts", name)?);
    }
    spike.helper.lock().map_err(|e| e.to_string())?.call(request, Duration::from_millis(timeout_ms))
}

fn output_path(spike: &Spike, name: &str) -> Result<PathBuf, String> {
    let folder = spike.output.clone().unwrap_or_else(std::env::temp_dir);
    Ok(folder.join(plain_name(name)?))
}

/// Looks into the Documents folder, which macOS guards with a permission question.
#[tauri::command(async)]
fn count_documents(app: AppHandle) -> Result<usize, String> {
    let folder = app.path().document_dir().map_err(|e| e.to_string())?;
    Ok(std::fs::read_dir(folder).map_err(|e| e.to_string())?.count())
}

#[tauri::command(async)]
fn save(spike: State<Spike>, name: String, base64: String) -> Result<(), String> {
    let bytes = STANDARD.decode(base64).map_err(|e| e.to_string())?;
    std::fs::write(output_path(&spike, &name)?, bytes).map_err(|e| e.to_string())
}

#[tauri::command]
fn finish(app: AppHandle, spike: State<Spike>, passed: bool) {
    if spike.output.is_some() {
        app.exit(if passed { 0 } else { 1 });
    }
}

fn main() {
    let mut arguments = std::env::args().skip(1);
    let mode = arguments.next().unwrap_or_default();
    let update_test = mode == "--update-test";
    let output = match mode.as_str() {
        "--self-test" | "--update-test" => arguments.next().map(PathBuf::from),
        _ => None,
    };
    if let Some(folder) = &output {
        std::fs::create_dir_all(folder).expect("the output folder could not be made");
    }
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(move |app| {
            app.manage(Spike { output, update_test, helper: Mutex::new(helper::Supervisor::new(app.handle())?) });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![environment, fixture, written_file, helper, qpdf, ocr, count_documents, update::install_update, update::identity, save, finish])
        .run(tauri::generate_context!())
        .expect("the window could not be opened");
}
