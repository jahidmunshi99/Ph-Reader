//! The native side of Ph Reader: owns the window, the files and the settings. The interface reaches
//! it only through the commands in [`commands`].

pub mod commands;
pub mod errors;

/// Opens the main window and runs until the user quits.
///
/// # Errors
///
/// Returns the Tauri error when the window or the web view cannot be created.
pub fn run() -> tauri::Result<()> {
    with_commands(tauri::Builder::default()).run(context())
}

/// The settings from `tauri.conf.json` and the permissions. The macro may be used only once, because
/// on macOS it also defines a symbol; the app and the tests share this function.
fn context<R: tauri::Runtime>() -> tauri::Context<R> {
    tauri::generate_context!()
}

/// Adds every command. The tests use the same list as the app.
fn with_commands<R: tauri::Runtime>(builder: tauri::Builder<R>) -> tauri::Builder<R> {
    builder.invoke_handler(tauri::generate_handler![commands::app_info::app_info])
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
