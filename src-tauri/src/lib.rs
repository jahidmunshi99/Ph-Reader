//! The native side of Ph Reader: owns the window, the files and the settings. The interface reaches
//! it only through the commands in [`commands`].

pub mod commands;
pub mod database;
pub mod errors;
pub mod logging;

use tauri::Manager;

/// Opens the main window and runs until the user quits.
///
/// # Errors
///
/// Returns the Tauri error when the window or the web view cannot be created.
pub fn run() -> tauri::Result<()> {
    with_commands(tauri::Builder::default())
        .setup(|app| {
            // Without a log the app still works, so a problem here must not stop the start.
            if let Err(error) =
                logging::start(&app.path().app_log_dir()?, app.path().home_dir().ok())
            {
                eprintln!("The log cannot be written: {error}");
            }
            log::info!("Started version {}", env!("CARGO_PKG_VERSION"));
            open_window(app.handle())?;
            Ok(())
        })
        .run(context())
}

/// Opens the window from `tauri.conf.json`.
///
/// On Windows a web view process that did not end with the app keeps its folder locked, sometimes
/// for good. The app must still open then, so after a few tries it uses a spare folder. Nothing is
/// lost by that: the web view keeps only its cache there, the settings are in the database.
fn open_window(app: &tauri::AppHandle) -> tauri::Result<()> {
    const TRIES_PER_FOLDER: u32 = 8;
    const SPARE_FOLDERS: u32 = 3;
    const PAUSE: std::time::Duration = std::time::Duration::from_millis(250);

    let config = &app.config().app.windows[0];
    let mut tried = 0;
    loop {
        let folder = tried / TRIES_PER_FOLDER;
        let mut window = tauri::WebviewWindowBuilder::from_config(app, config)?;
        if folder > 0 {
            let name = format!("web-view-{folder}");
            window = window.data_directory(app.path().app_local_data_dir()?.join(name));
        }
        let Err(error) = window.build() else {
            if tried > 0 {
                log::info!("The window opened after {tried} failed tries, with folder {folder}");
            }
            return Ok(());
        };
        if tried == 0 {
            log::warn!("The window did not open, trying again: {error}");
        }
        tried += 1;
        if tried == TRIES_PER_FOLDER * (SPARE_FOLDERS + 1) {
            log::error!("The window cannot be opened: {error}");
            return Err(error);
        }
        std::thread::sleep(PAUSE);
    }
}

/// The settings from `tauri.conf.json` and the permissions. The macro may be used only once, because
/// on macOS it also defines a symbol; the app and the tests share this function.
fn context<R: tauri::Runtime>() -> tauri::Context<R> {
    tauri::generate_context!()
}

/// Adds every command. The tests use the same list as the app.
fn with_commands<R: tauri::Runtime>(builder: tauri::Builder<R>) -> tauri::Builder<R> {
    builder
        .manage(commands::settings::Store::default())
        .invoke_handler(tauri::generate_handler![
            commands::app_info::app_info,
            commands::log_problem::log_problem,
            commands::settings::load_settings,
            commands::settings::save_settings,
        ])
}

#[cfg(test)]
mod tests {
    use tauri::ipc::{CallbackFn, InvokeBody};
    use tauri::test::{INVOKE_KEY, get_ipc_response, mock_builder};
    use tauri::webview::InvokeRequest;

    use super::*;

    /// Calls a command the way the window does, with the real permissions.
    fn call(command: &str) -> Result<serde_json::Value, serde_json::Value> {
        let app = with_commands(mock_builder()).build(context()).unwrap();
        let window = tauri::WebviewWindowBuilder::new(&app, "main", Default::default())
            .build()
            .unwrap();
        get_ipc_response(
            &window,
            InvokeRequest {
                cmd: command.into(),
                callback: CallbackFn(0),
                error: CallbackFn(1),
                url: if cfg!(windows) {
                    "http://tauri.localhost"
                } else {
                    "tauri://localhost"
                }
                .parse()
                .unwrap(),
                body: InvokeBody::default(),
                headers: Default::default(),
                invoke_key: INVOKE_KEY.to_owned(),
            },
        )
        .map(|body| body.deserialize().unwrap())
    }

    #[test]
    fn the_window_can_read_the_app_info() {
        let info = call("app_info").unwrap();
        assert_eq!(info["version"], env!("CARGO_PKG_VERSION"));
        assert_eq!(info["os"], std::env::consts::OS);
    }

    #[test]
    fn the_window_can_write_to_the_log() {
        call("log_problem").unwrap_err(); // Allowed, but the message is missing.
        assert!(format!("{:?}", call("log_problem")).contains("missing required key message"));
    }

    #[test]
    fn the_window_can_control_itself() {
        assert_eq!(call("plugin:window|is_fullscreen").unwrap(), false);
        call("plugin:window|minimize").unwrap();
    }

    #[test]
    fn the_window_cannot_call_what_is_not_allowed() {
        assert!(call("plugin:app|version").is_err());
        assert!(call("plugin:window|set_size").is_err());
        assert!(call("plugin:webview|create_webview_window").is_err());
        assert!(call("no_such_command").is_err());
    }
}
