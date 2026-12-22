//! THROWAWAY Phase 1A spike, not application code.
//!
//! PDFium in its own process. One JSON request per line on stdin, one JSON
//! answer per line on stdout. The process that starts it owns timeouts and
//! restarts.

mod bengali;
mod pdfium;

use serde_json::{json, Value};
use std::io::{BufRead, Write};

fn main() {
    let library = std::env::args().nth(1).unwrap_or_else(|| {
        eprintln!("usage: ph-spike-pdf-helper <absolute path to the PDFium library>");
        std::process::exit(2)
    });
    let engine = match pdfium::Engine::load(&library) {
        Ok(engine) => engine,
        Err(message) => {
            eprintln!("{message}");
            std::process::exit(3)
        }
    };

    let mut out = std::io::stdout();
    for line in std::io::stdin().lock().lines() {
        let Ok(line) = line else { break };
        let request: Value = match serde_json::from_str(&line) {
            Ok(value) => value,
            Err(error) => json!({ "op": "invalid", "error": error.to_string() }),
        };
        let mut answer = match handle(&engine, &request) {
            Ok(value) => json!({ "ok": true, "result": value }),
            Err(message) => json!({ "ok": false, "error": message }),
        };
        answer["id"] = request["id"].clone();
        if writeln!(out, "{answer}").and_then(|_| out.flush()).is_err() {
            break; // The parent is gone.
        }
    }
}

fn text<'a>(request: &'a Value, key: &str) -> Result<&'a str, String> {
    request[key].as_str().ok_or(format!("missing \"{key}\""))
}

fn handle(engine: &pdfium::Engine, request: &Value) -> Result<Value, String> {
    match request["op"].as_str().unwrap_or("") {
        "ping" => Ok(json!({ "pid": std::process::id(), "arch": std::env::consts::ARCH, "build": option_env!("SPIKE_VERSION").unwrap_or("0.0.1") })),
        "info" => engine.info(text(request, "path")?),
        "text" => engine.page_text(text(request, "path")?, request["page"].as_i64().unwrap_or(0) as i32),
        "statedText" => engine.stated_text(text(request, "path")?, request["page"].as_i64().unwrap_or(0) as i32),
        "render" => engine.render(
            text(request, "path")?,
            request["page"].as_i64().unwrap_or(0) as i32,
            request["scale"].as_f64().unwrap_or(1.0) as f32,
            text(request, "out")?,
        ),
        "addText" => bengali::write_text_pdf(
            engine,
            text(request, "font")?,
            text(request, "text")?,
            text(request, "out")?,
        ),
        // Failure injection, so the parent's recovery can be tested for real.
        "crash" => std::process::abort(),
        "hang" => loop {
            std::thread::sleep(std::time::Duration::from_secs(60))
        },
        other => Err(format!("unknown op \"{other}\"")),
    }
}
