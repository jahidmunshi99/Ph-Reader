//! Prepares the Tauri build. Listing the commands here turns each one into a permission, so the
//! window can only call what `capabilities/` allows.

fn main() {
    let commands = tauri_build::AppManifest::new().commands(&[
        "app_info",
        "load_settings",
        "save_settings",
        "log_problem",
        "pick_documents",
        "start_documents",
        "read_document",
        "close_document",
        "save_attachment",
        "read_marks",
        "read_signatures",
        "preview_document",
        "save_document",
        "pick_sources",
        "collect_pages",
        "divide_document",
        "parts_folder",
        "split_document",
        "inspect_protection",
        "protect_document",
        "redact_document",
        "read_fonts",
        "describe_document",
        "recognize_page",
        "save_recognized",
        "save_text",
        "save_picture",
        "show_file",
        "pick_material",
        "create_document",
        "shrink_document",
        "find_office",
        "convert_office",
        "stop_office",
        "pick_picture",
        "add_picture",
        "recent_documents",
        "remember_document",
        "open_recent",
        "star_recent",
        "locate_recent",
        "clear_recent",
        "open_link",
        "list_printers",
        "describe_printer",
        "start_printing",
        "print_sheet",
        "end_printing",
        "open_printer_settings",
        "window_paper",
    ]);
    if let Err(error) =
        tauri_build::try_build(tauri_build::Attributes::new().app_manifest(commands))
    {
        println!("cargo::error={error:#}");
    }
}
