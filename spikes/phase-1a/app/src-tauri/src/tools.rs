//! Runs qpdf and Tesseract, each as its own short-lived process.

use std::{
    ffi::OsString,
    io::{Read, Write},
    path::Path,
    process::{Command, Stdio},
    time::{Duration, Instant},
};

/// Starts a program that sits next to this one, feeds it `input`, and returns
/// what it printed. It runs in `folder`, so that it can be given short plain
/// paths: Tesseract cannot open some full Windows paths.
/// A program that runs too long is stopped.
pub fn run(name: &str, arguments: &[OsString], folder: &Path, input: Vec<u8>, timeout: Duration) -> Result<Vec<u8>, String> {
    let program = std::env::current_exe()
        .map_err(|e| e.to_string())?
        .with_file_name(format!("{name}{}", std::env::consts::EXE_SUFFIX));
    let mut command = Command::new(program);
    command.args(arguments).current_dir(folder).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    let mut child = command.spawn().map_err(|e| format!("{name} did not start: {e}"))?;

    // All three pipes move at once, so a full one cannot block the others.
    let mut stdin = child.stdin.take().ok_or("no input pipe")?;
    std::thread::spawn(move || stdin.write_all(&input));
    let mut stdout = child.stdout.take().ok_or("no output pipe")?;
    let output = std::thread::spawn(move || {
        let mut bytes = Vec::new();
        stdout.read_to_end(&mut bytes).map(|_| bytes)
    });
    let mut stderr = child.stderr.take().ok_or("no error pipe")?;
    let messages = std::thread::spawn(move || {
        let mut text = String::new();
        let _ = stderr.read_to_string(&mut text);
        text
    });

    let started = Instant::now();
    let status = loop {
        if let Some(status) = child.try_wait().map_err(|e| e.to_string())? {
            break status;
        }
        if started.elapsed() > timeout {
            let _ = child.kill();
            let _ = child.wait();
            return Err(format!("{name} took too long"));
        }
        std::thread::sleep(Duration::from_millis(10));
    };
    let output = output.join().map_err(|_| "output reader failed")?.map_err(|e| e.to_string())?;
    let messages = messages.join().unwrap_or_default();
    if status.success() {
        Ok(output)
    } else {
        Err(format!("{name} failed ({:?}): {}", status.code(), messages.trim()))
    }
}
