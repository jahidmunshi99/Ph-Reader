//! The native side of PhReader: owns the window, the files and the settings. The interface reaches
//! it only through the commands in [`commands`].

pub mod commands;
pub mod database;
pub mod documents;
pub mod errors;
pub mod helper;
pub mod logging;
pub mod office;
#[cfg(windows)]
pub mod one_window;
pub mod printing;
pub mod recognition;
pub mod recovery;
pub mod updates;

use tauri::Manager;
use tauri::webview::NewWindowResponse;

/// Opens the main window and runs until the user quits.
///
/// # Errors
///
/// Returns the Tauri error when the window or the web view cannot be created.
pub fn run() -> tauri::Result<()> {
    let builder = tauri::Builder::default();
    #[cfg(windows)]
    let builder = one_window::use_one_window(builder);
    let app = with_commands(builder)
        .setup(|app| {
            // Without a log the app still works, so a problem here must not stop the start.
            if let Err(error) =
                logging::start(&app.path().app_log_dir()?, app.path().home_dir().ok())
            {
                eprintln!("The log cannot be written: {error}");
            }
            let resources = app.path().resource_dir()?;
            app.manage(recognition::Recognizer::new(&resources));
            log::info!("Started version {}", app.package_info().version);
            open_window(app.handle())?;
            Ok(())
        })
        .on_window_event(commands::documents::open_dropped)
        .build(context())?;
    app.run(|app, event| match event {
        tauri::RunEvent::Exit => app.state::<documents::Documents>().close_all(),
        // Files that were opened in Finder or dropped on the icon, also those the app is started with.
        #[cfg(target_os = "macos")]
        tauri::RunEvent::Opened { urls } => {
            let files = urls.iter().filter_map(|url| url.to_file_path().ok());
            commands::documents::hand_over(app, files.collect());
        }
        _ => {}
    });
    Ok(())
}

/// Opens the window from `tauri.conf.json`.
///
/// On Windows a copy of the app that hangs keeps the folder of its web view locked. The app
/// must still open then, so after a few tries it uses a spare folder. Nothing is lost by that: the
/// web view keeps only its cache there, the settings are in the database.
fn open_window(app: &tauri::AppHandle) -> tauri::Result<()> {
    const TRIES_PER_FOLDER: u32 = 8;
    const SPARE_FOLDERS: u32 = 3;
    const PAUSE: std::time::Duration = std::time::Duration::from_millis(250);

    let config = &app.config().app.windows[0];
    let mut tried = 0;
    loop {
        let folder = tried / TRIES_PER_FOLDER;
        // The window only ever shows the app itself, whatever a link in a document asks for, and never
        // opens another one.
        let mut window = tauri::WebviewWindowBuilder::from_config(app, config)?
            .on_navigation(is_app_page)
            .on_new_window(|_, _| NewWindowResponse::Deny);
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

/// Tells if an address is a page of the app: its own in a release, the Vite server while developing.
fn is_app_page(url: &tauri::Url) -> bool {
    let is_dev_server =
        cfg!(debug_assertions) && url.host_str() == Some("localhost") && url.port() == Some(1420);
    url.scheme() == "tauri" || url.host_str() == Some("tauri.localhost") || is_dev_server
}

/// The settings from `tauri.conf.json` and the permissions. The macro may be used only once, because
/// on macOS it also defines a symbol; the app and the tests share this function.
fn context<R: tauri::Runtime>() -> tauri::Context<R> {
    tauri::generate_context!()
}

/// Adds every command. The tests use the same list as the app.
fn with_commands<R: tauri::Runtime>(builder: tauri::Builder<R>) -> tauri::Builder<R> {
    builder
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(commands::settings::Store::default())
        .manage(documents::Documents::default())
        .manage(commands::documents::Handed::default())
        .manage(helper::Helper::default())
        .manage(recovery::Recovery::default())
        .manage(office::Office::default())
        .manage(commands::conversion::Made::default())
        .manage(printing::Press::default())
        .manage(updates::Updates::default())
        .invoke_handler(tauri::generate_handler![
            commands::app_info::app_info,
            commands::documents::pick_documents,
            commands::documents::start_documents,
            commands::documents::handed_documents,
            commands::documents::read_document,
            commands::documents::close_document,
            commands::attachments::save_attachment,
            commands::marks::read_marks,
            commands::marks::find_words,
            commands::signatures::read_signatures,
            commands::marks::preview_document,
            commands::marks::save_document,
            commands::new_files::pick_sources,
            commands::new_files::collect_pages,
            commands::new_files::divide_document,
            commands::new_files::parts_folder,
            commands::new_files::split_document,
            commands::new_files::inspect_protection,
            commands::new_files::protect_document,
            commands::new_files::redact_document,
            commands::properties::read_fonts,
            commands::properties::describe_document,
            commands::recognition::recognize_page,
            commands::recognition::save_recognized,
            commands::recognition::save_text,
            commands::conversion::save_picture,
            commands::conversion::show_file,
            commands::conversion::open_file,
            commands::conversion::pick_material,
            commands::conversion::create_document,
            commands::conversion::shrink_document,
            commands::conversion::find_office,
            commands::conversion::convert_office,
            commands::conversion::stop_office,
            commands::pictures::pick_picture,
            commands::pictures::add_picture,
            commands::recovery::keep_work,
            commands::recovery::forget_work,
            commands::recovery::list_work,
            commands::recovery::restore_work,
            commands::recovery::discard_work,
            commands::recovery::read_picture,
            commands::links::open_link,
            commands::printing::list_printers,
            commands::printing::describe_printer,
            commands::printing::start_printing,
            commands::printing::print_sheet,
            commands::printing::end_printing,
            commands::printing::open_printer_settings,
            commands::printing::window_paper,
            commands::log_problem::log_problem,
            commands::recent::recent_documents,
            commands::recent::remember_document,
            commands::recent::open_recent,
            commands::recent::star_recent,
            commands::recent::locate_recent,
            commands::recent::clear_recent,
            commands::recent::last_page,
            commands::recent::leave_page,
            commands::settings::load_settings,
            commands::settings::save_settings,
            commands::settings::open_default_apps,
            commands::updates::load_updates,
            commands::updates::check_update,
            commands::updates::download_update,
            commands::updates::stop_update,
            commands::updates::install_update,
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
    fn the_window_can_close_and_read_documents() {
        call("start_documents").unwrap();
        call("handed_documents").unwrap();
        let commands = [
            "read_document",
            "close_document",
            "read_marks",
            "read_signatures",
            "preview_document",
            "save_document",
            "parts_folder",
            "inspect_protection",
            "read_fonts",
            "keep_work",
            "forget_work",
        ];
        for command in commands {
            let error = format!("{:?}", call(command));
            assert!(error.contains("missing required key id"), "{error}");
        }
        for (command, key) in [
            ("find_words", "source"),
            ("collect_pages", "sources"),
            ("divide_document", "source"),
            ("split_document", "source"),
            ("protect_document", "source"),
            ("redact_document", "source"),
            ("describe_document", "source"),
            ("save_recognized", "source"),
            ("save_text", "id"),
            ("show_file", "file"),
            ("pick_material", "material"),
            ("create_document", "id"),
            ("shrink_document", "source"),
            ("find_office", "isChoosing"),
            ("convert_office", "id"),
            ("describe_printer", "printer"),
            ("start_printing", "ticket"),
            ("end_printing", "job"),
            ("restore_work", "number"),
            ("discard_work", "numbers"),
            ("read_picture", "document"),
            ("check_update", "isAutomatic"),
            ("download_update", "onProgress"),
        ] {
            let error = format!("{:?}", call(command));
            let expected = format!("missing required key {key}");
            assert!(error.contains(&expected), "{error}");
        }
        // It takes bytes, and there are none.
        for command in ["add_picture", "save_picture"] {
            let error = format!("{:?}", call(command));
            assert!(error.contains("the picture is not complete"), "{error}");
        }
        let error = format!("{:?}", call("print_sheet"));
        assert!(error.contains("the sheet is not complete"), "{error}");
        call("stop_office").unwrap();
        call("stop_update").unwrap();
    }

    #[test]
    fn a_link_cannot_replace_the_app() {
        let is_app = |url: &str| is_app_page(&url.parse().unwrap());
        assert!(is_app("tauri://localhost/"));
        assert!(is_app("http://tauri.localhost/"));
        assert!(!is_app("https://example.com/tauri.localhost"));
        assert!(!is_app("file:///etc/passwd"));
    }

    #[test]
    fn the_window_cannot_call_what_is_not_allowed() {
        assert!(call("plugin:app|version").is_err());
        assert!(call("plugin:dialog|open").is_err());
        assert!(call("plugin:opener|open_url").is_err());
        assert!(call("plugin:updater|check").is_err());
        assert!(call("plugin:window|set_size").is_err());
        assert!(call("plugin:webview|create_webview_window").is_err());
        assert!(call("no_such_command").is_err());
    }
}
