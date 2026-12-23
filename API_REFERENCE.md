# Ph Reader --- API and Native Command Reference

## 1. Purpose

This document defines the policy and template for frontend-to-native
interfaces. Update it with actual command names and schemas as they are
implemented. Do not treat proposed examples as implemented APIs.

## Implemented Commands

Every command is called through `src/services/native/`, which checks the
answer against a schema. A command must also be listed in
`src-tauri/build.rs` and allowed in `src-tauri/capabilities/default.json`.

### `app_info`

-   **Purpose:** version and system of the running app.
-   **Input:** none.
-   **Output:** `{ version: string, os: "macos" | "windows" | "linux",
    arch: string }`.
-   **Errors:** none today.
-   **Side effects:** none. **Permission:** `allow-app-info`.
-   **JavaScript:** `getAppInfo()` in `src/services/native/app-info.js`.

### `load_settings`

-   **Purpose:** settings to draw the first window with.
-   **Input:** none.
-   **Output:** `{ settings, notice, dataFolder, logFile }`. `settings` is
    `{ theme: "system" | "light" | "dark", reduceMotion, rememberFiles,
    showPreviews, recentAsList }`, all but the first `boolean`.
    `notice` is `null`, `DATABASE_REPLACED`, `DATABASE_NEWER` or
    `DATABASE_UNAVAILABLE` (see `DATABASE.md`).
-   **Errors:** `STORAGE`, `INTERNAL`.
-   **Side effects:** opens or makes the database the first time.
-   **Permission:** `allow-load-settings`. **JavaScript:**
    `loadSettings()` in `src/services/native/settings.js`.

### `save_settings`

-   **Purpose:** saves all settings in one transaction.
-   **Input:** `{ settings }`, as above. Unknown names are refused.
-   **Output:** `null`. **Errors:** `STORAGE`, `INTERNAL`; the old
    settings stay.
-   **Permission:** `allow-save-settings`. **JavaScript:**
    `saveSettings()` in `src/services/native/settings.js`.

### `log_problem`

-   **Purpose:** writes a problem of the interface to the local log.
-   **Input:** `{ message: string }`, cut after 2000 characters. It must
    not contain document text.
-   **Output:** `null`. **Errors:** none.
-   **Permission:** `allow-log-problem`. **JavaScript:** `logProblem()` in
    `src/services/native/log.js`.

### Documents

JavaScript: `src/services/native/documents.js`. Rust:
`src-tauri/src/commands/documents.rs`. The interface never sees a path.
`Opened` is `{ documents: [{ id, name, size }], failures: [{ name, code }] }`;
a file that is already open keeps its `id`.

| Command | Input | Output | Notes |
|---|---|---|---|
| `pick_documents` | none | `Opened` | Shows the system's file dialog |
| `start_documents` | none | `Opened` | Files the app was started with |
| `read_document` | `{ id, begin, end }` | Raw bytes | A part of the file |
| `close_document` | `{ id }` | `null` | Lets go of the file |

Dropped files arrive as an event with an `Opened`.

### Recent files

JavaScript: `src/services/native/recent.js`. Recent files have their own
ids.

| Command | Input | Output | Notes |
|---|---|---|---|
| `recent_documents` | none | List of files | Says which are missing, which have a star, and the number of those that are open |
| `remember_document` | `{ id, pageCount, isProtected, previews }` | `null` | Previews are small JPEG `data:` URLs, checked in Rust |
| `open_recent` | `{ id }` | `Opened` | |
| `star_recent` | `{ id, isStarred }` | `null` | Files with a star are never pushed off the list |
| `locate_recent` | `{ id }` | `Opened` | Asks where a moved file is |
| `clear_recent` | none | `null` | Forgets all files |

### Links and attachments

| Command | Input | Output | Notes |
|---|---|---|---|
| `open_link` | `{ url }` | `null` | Only `https`, `http` and `mailto`; the interface asks first |
| `save_attachment` | Raw bytes, name in the header `file-name` | `false` when cancelled | Shows the save dialog; refuses an open document |

### Window and menu

The interface also uses these commands of Tauri itself. The Rust tests
check that others, such as `set_size`, are refused.

-   `core:window`: close, minimize, toggle maximize, full screen, set the
    title, and move the window by its title bar. **JavaScript:**
    `controlWindow()` and `setWindowTitle()` in
    `src/services/native/window.js`.
-   `core:webview`: open the print window; only macOS needs it, where
    Tauri answers `window.print()` with it.
-   `core:menu`: create a menu and make it the app menu, used only on
    macOS. **JavaScript:** `setSystemMenu()` in
    `src/services/native/menu.js`.

### Error codes

A failed command returns `{ code, message }`. The code chooses the text
in `src/locales/en/common.json`. The message is for developers and must
not contain document text or personal paths.

| Code | Set by | Meaning |
|---|---|---|
| `INTERNAL` | Native side | Something the user cannot fix |
| `STORAGE` | Native side | The settings could not be read or written |
| `FILE_NOT_FOUND` | Native side | The file was moved or deleted |
| `PERMISSION_DENIED` | Native side | The system does not let the app read the file |
| `FILE_UNREADABLE` | Native side | The file cannot be read for another reason |
| `FILE_NOT_SAVED` | Native side | A new file could not be written |
| `LINK_NOT_ALLOWED` | Native side | This kind of link is never opened |
| `NATIVE_UNAVAILABLE` | Interface | The native side is not there |
| `INVALID_RESPONSE` | Interface | The answer did not match its schema |

## 2. Command Design Rules

-   Commands must have one clear responsibility.
-   Describe inputs and outputs with JSDoc on the JavaScript side
    (JavaScript only, no TypeScript) and validate them at runtime with
    a schema before sending.
-   Validate every argument in Rust.
-   Return structured results.
-   Use stable error codes.
-   Avoid passing large binary data through JSON IPC when file paths or
    streaming alternatives are safer.
-   Apply permission checks.
-   Document side effects and cancellation behavior.

## 3. Proposed Command Groups

### Document

-   Open document metadata
-   Inspect document capabilities
-   Close document resources
-   Read page metadata

### Filesystem

-   Select file
-   Select output destination
-   Validate path access
-   Create safe temporary working copy
-   Commit verified output

### PDF Operations

-   Merge documents
-   Split document
-   Extract pages
-   Insert pages
-   Rotate pages
-   Delete pages
-   Export page images

### OCR

-   Start OCR job
-   Read OCR progress
-   Cancel OCR job
-   Retrieve OCR result

### Database

-   Save reading progress
-   List recent files
-   Manage favorites
-   Manage collections

### Helper processes

-   PDFium, qpdf, and Tesseract helpers use a versioned
    request/response protocol, documented here once defined.

### Updates

-   Read and change automatic update-check consent
-   Check for updates
-   Retrieve release information
-   Install verified update

## 4. Command Documentation Template

For every implemented command document:

-   Name
-   Description
-   Input schema
-   Output schema
-   Required permissions
-   Validation
-   Side effects
-   Error codes
-   Cancellation behavior
-   Example invocation
-   Unit/integration test references
-   Platform differences

## 5. Error Model

Use stable categories such as: - `INVALID_INPUT` - `PERMISSION_DENIED` -
`FILE_NOT_FOUND` - `UNSUPPORTED_PDF_FEATURE` - `PASSWORD_REQUIRED` -
`ENGINE_ERROR` - `OUTPUT_VALIDATION_FAILED` - `DISK_FULL` -
`CANCELLED` - `UPDATE_SIGNATURE_INVALID`

Do not expose stack traces or sensitive paths in user-facing messages.
Keep detailed diagnostics in privacy-safe local logs.
