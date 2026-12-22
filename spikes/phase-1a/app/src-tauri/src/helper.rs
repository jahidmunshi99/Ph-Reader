//! Starts the PDFium helper, talks to it, and replaces it when it dies or hangs.

use serde_json::Value;
use std::{
    io::{BufRead, BufReader, Read, Write},
    path::PathBuf,
    process::{Child, ChildStderr, ChildStdin, Command, Stdio},
    sync::mpsc::{self, Receiver, RecvTimeoutError},
    time::Duration,
};
use tauri::{path::BaseDirectory, AppHandle, Manager};

pub struct Supervisor {
    program: PathBuf,
    library: PathBuf,
    running: Option<Running>,
    next_id: u64,
}

struct Running {
    child: Child,
    input: ChildStdin,
    errors: ChildStderr,
    answers: Receiver<String>,
}

impl Running {
    /// Says why the helper ended, in its own words if it left any.
    fn stopped(mut self) -> String {
        let _ = self.child.kill();
        let status = self.child.wait().map(|status| status.to_string()).unwrap_or_default();
        let mut message = String::new();
        let _ = (&mut self.errors).take(2000).read_to_string(&mut message);
        format!("HELPER_STOPPED ({status}) {}", message.trim())
    }
}

impl Drop for Running {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

impl Supervisor {
    pub fn new(app: &AppHandle) -> Result<Self, Box<dyn std::error::Error>> {
        let folder = std::env::current_exe()?.parent().ok_or("no program folder")?.to_path_buf();
        let library = if cfg!(target_os = "macos") {
            folder.join("../Frameworks/libpdfium.dylib")
        } else {
            let name = if cfg!(windows) { "lib/pdfium.dll" } else { "lib/libpdfium.so" };
            app.path().resolve(name, BaseDirectory::Resource)?
        };
        Ok(Self {
            program: folder.join(format!("pdf-helper{}", std::env::consts::EXE_SUFFIX)),
            library,
            running: None,
            next_id: 0,
        })
    }

    /// Ends the helper now, so that its file can be replaced.
    pub fn stop(&mut self) {
        self.running = None;
    }

    fn start(&self) -> Result<Running, String> {
        let mut command = Command::new(&self.program);
        command.arg(&self.library).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped());
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x0800_0000;
            command.creation_flags(CREATE_NO_WINDOW);
        }
        let mut child = command.spawn().map_err(|e| format!("the helper did not start: {e}"))?;
        let input = child.stdin.take().ok_or("no helper input")?;
        let output = child.stdout.take().ok_or("no helper output")?;
        let errors = child.stderr.take().ok_or("no helper messages")?;
        let (sender, answers) = mpsc::channel();
        std::thread::spawn(move || {
            for line in BufReader::new(output).lines().map_while(Result::ok) {
                if sender.send(line).is_err() {
                    break;
                }
            }
        });
        Ok(Running { child, input, errors, answers })
    }

    /// A dead or late helper is dropped here; the next call starts a fresh one.
    pub fn call(&mut self, mut request: Value, timeout: Duration) -> Result<Value, String> {
        let mut running = match self.running.take() {
            Some(running) => running,
            None => self.start()?,
        };
        self.next_id += 1;
        request["id"] = self.next_id.into();
        if writeln!(running.input, "{request}").is_err() {
            return Err(running.stopped());
        }
        let line = match running.answers.recv_timeout(timeout) {
            Ok(line) => line,
            Err(RecvTimeoutError::Timeout) => return Err("HELPER_TIMED_OUT".into()),
            Err(RecvTimeoutError::Disconnected) => return Err(running.stopped()),
        };
        let answer: Value = serde_json::from_str(&line).map_err(|e| e.to_string())?;
        if answer["id"] != request["id"] {
            return Err("the helper answered a different request".into());
        }
        self.running = Some(running);
        if answer["ok"] == true {
            Ok(answer["result"].clone())
        } else {
            Err(answer["error"].as_str().unwrap_or("unknown helper error").to_string())
        }
    }
}
