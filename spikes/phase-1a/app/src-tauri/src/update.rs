//! Tries the real updater without publishing anything.
//!
//! Version 0.0.1 carries the 0.0.2 package inside itself and serves it from a
//! tiny web server that only this computer can reach.

use crate::Spike;
use serde_json::{json, Value};
use std::{
    io::{BufRead, BufReader, Write},
    net::{TcpListener, TcpStream},
    path::PathBuf,
    sync::{Arc, Mutex},
};
use tauri::{path::BaseDirectory, AppHandle, Manager, State};
use tauri_plugin_updater::UpdaterExt;

/// The folder with the next version, if this build carries one.
pub fn package_folder(app: &AppHandle) -> Option<PathBuf> {
    let folder = app.path().resolve("update", BaseDirectory::Resource).ok()?;
    folder.join("package").is_file().then_some(folder)
}

struct Server {
    address: String,
    requests: Arc<Mutex<Vec<String>>>,
}

fn serve(folder: PathBuf, damaged: bool) -> Result<Server, String> {
    let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| e.to_string())?;
    let address = format!("http://{}", listener.local_addr().map_err(|e| e.to_string())?);
    let requests = Arc::new(Mutex::new(Vec::new()));
    let (base, log) = (address.clone(), requests.clone());
    std::thread::spawn(move || {
        for stream in listener.incoming().flatten() {
            let _ = answer(stream, &folder, &base, damaged, &log);
        }
    });
    Ok(Server { address, requests })
}

fn answer(mut stream: TcpStream, folder: &std::path::Path, base: &str, damaged: bool, log: &Mutex<Vec<String>>) -> std::io::Result<()> {
    let head: Vec<String> = BufReader::new(stream.try_clone()?)
        .lines()
        .map_while(Result::ok)
        .take_while(|line| !line.is_empty())
        .collect();
    let first = head.first().cloned().unwrap_or_default();
    if let Ok(mut log) = log.lock() {
        log.push(head.join(" | "));
    }
    let body = if first.contains("/package") {
        let mut bytes = std::fs::read(folder.join("package"))?;
        if damaged {
            let middle = bytes.len() / 2;
            bytes[middle] ^= 1;
        }
        bytes
    } else {
        let signature = std::fs::read_to_string(folder.join("signature"))?;
        json!({ "version": "0.0.2", "url": format!("{base}/package"), "signature": signature.trim() }).to_string().into_bytes()
    };
    write!(stream, "HTTP/1.1 200 OK\r\nContent-Length: {}\r\nConnection: close\r\n\r\n", body.len())?;
    stream.write_all(&body)
}

/// Installs 0.0.2 over this copy and starts it again. With `damaged`, one bit of
/// the package is changed and the updater must refuse it.
#[tauri::command]
pub async fn install_update(app: AppHandle, damaged: bool) -> Result<Value, String> {
    let folder = package_folder(&app).ok_or("this build carries no update")?;
    let server = serve(folder, damaged)?;
    let endpoint = format!("{}/latest.json", server.address).parse().map_err(|_| "bad address")?;
    let before_exit = app.clone();
    let update = app
        .updater_builder()
        .endpoints(vec![endpoint])
        .map_err(|e| e.to_string())?
        .on_before_exit(move || stop_helper(&before_exit))
        .build()
        .map_err(|e| e.to_string())?
        .check()
        .await
        .map_err(|e| e.to_string())?
        .ok_or("no update was offered")?;
    let bytes = update.download(|_, _| {}, || {}).await.map_err(|e| format!("refused: {e}"))?;

    // What the updater told the server, kept for the report.
    let requests = server.requests.lock().map(|log| log.clone()).unwrap_or_default();
    if let Some(output) = &app.state::<Spike>().output {
        std::fs::write(output.join("updater-requests.json"), json!(requests).to_string()).map_err(|e| e.to_string())?;
    }
    stop_helper(&app);
    update.install(bytes).map_err(|e| format!("not installed: {e}"))?;
    // Windows never gets here: its installer closes and restarts the program.
    app.restart()
}

fn stop_helper(app: &AppHandle) {
    if let Ok(mut helper) = app.state::<Spike>().helper.lock() {
        helper.stop();
    }
}

/// How macOS sees this copy: its signature and any "downloaded from the internet" mark.
#[tauri::command(async)]
pub fn identity(_spike: State<Spike>) -> Result<Value, String> {
    if !cfg!(target_os = "macos") {
        return Ok(Value::Null);
    }
    let program = std::env::current_exe().map_err(|e| e.to_string())?;
    let bundle = program.ancestors().nth(3).ok_or("not inside an app bundle")?.to_path_buf();
    let ask = |tool: &str, arguments: &[&str]| {
        std::process::Command::new(tool)
            .args(arguments)
            .arg(&bundle)
            .output()
            .map(|out| format!("{}{}", String::from_utf8_lossy(&out.stdout), String::from_utf8_lossy(&out.stderr)).trim().to_string())
            .unwrap_or_else(|e| e.to_string())
    };
    let signature = ask("/usr/bin/codesign", &["-dvvv"]);
    let hash = signature.lines().find(|line| line.starts_with("CDHash=")).unwrap_or("no CDHash").to_string();
    Ok(json!({
        "bundle": bundle,
        "translocated": bundle.to_string_lossy().contains("/AppTranslocation/"),
        "adHoc": signature.contains("Signature=adhoc"),
        "hash": hash,
        "valid": ask("/usr/bin/codesign", &["--verify", "--deep", "--strict"]).is_empty(),
        "quarantine": ask("/usr/bin/xattr", &["-p", "com.apple.quarantine"]),
    }))
}
