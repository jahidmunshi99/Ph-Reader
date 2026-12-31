# PhReader --- API and Native Command Reference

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
-   **Output:** `{ settings, notice, dataFolder, logFile, accountName }`.
    `settings` is `{ theme: "system" | "light" | "dark", reduceMotion,
    spacing: "comfortable" | "compact", pageArea: "theme" | "light" | "dark",
    firstZoom: "auto" | "page-width" | "page-fit" | "actual",
    firstLayout: "single" | "continuous" | "two", continueReading,
    showLinks, askLinks,
    rememberFiles, showPreviews, recentAsList, keepUnsaved, print,
    commentName }`; the last is a text, `print` is described below, the
    others are `boolean`. `accountName` is the name of the person's
    account on this computer, used when `commentName` is empty.
    `print` is what the print dialog starts with: `{ printer, copies, sides:
    "printer" | "one" | "longEdge" | "shortEdge", paper: "printer" | "A4" |
    "A3" | "A5" | "B5" | "Letter" | "Legal" | "Tabloid", direction: "auto" |
    "portrait" | "landscape", size: "fit" | "actual", content: "comments" |
    "document", perSheet, isGray }`; `printer` is `null` for the usual one.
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

### `open_default_apps`

-   **Purpose:** opens the page of Windows Settings where the person chooses
    the app for PDF files.
-   **Input:** none. **Output:** `null`. **Errors:** `INTERNAL`, always on
    other systems.
-   **Permission:** `allow-open-default-apps`. **JavaScript:**
    `openDefaultApps()` in `src/services/native/settings.js`.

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
| `handed_documents` | none | `Opened` | Files the person opened in the file manager while the app runs. Each is given once |
| `read_document` | `{ id, begin, end }` | Raw bytes | A part of the file |
| `close_document` | `{ id }` | `null` | Lets go of the file |

Dropped files arrive as the event `documents-dropped` with an `Opened`. The
event `documents-handed` has no content; it says that `handed_documents` has
files.

### Marks and saving

JavaScript: `src/services/native/marks.js`. Rust:
`src-tauri/src/commands/marks.rs`. `changes` is `{ operations, objects }`:
all changes of marks since the document was opened, and the new objects on
its pages, the lowest first. When pages changed, it also has `files` (open
documents that pages come from), `added` (the added pages) and `order` (the
pages with their turns, and with `crop` the part that is shown). `stamps`
has the headers, page numbers and watermarks that are different, one for
each kind, with every line and picture that they draw; without `settings`
the kind is removed. `fields` has the fields of a form that were filled
in: the value, and for each place on a page the lines of words with their
place, or whether a button is on. The types `Mark` (also used for objects) and
`Operation` are in `src-tauri/src/helper/marks.rs`, `Changes` is in
`src-tauri/src/helper/mod.rs`, `Stamp` is in
`src-tauri/src/helper/stamps.rs`, and `Filled` is in
`src-tauri/src/helper/forms.rs`. The password is passed on and not kept.

| Command | Input | Output | Notes |
|---|---|---|---|
| `read_marks` | `{ id, password }` | `{ marks, stamps, wider, labels, isSigned }` | `labels` has the names of fields that only the group above them has; `stamps` has the settings and the layer of what PhReader added; `wider` has the whole space of cropped pages |
| `find_words` | `{ source, page, area }` | `"seen"`, `"unseen"` or `"none"` | Whether the letters in this part of a page can be replaced: they are drawn, they are only for searching (a scan), or they cannot be taken out safely |
| `preview_document` | `{ id, password, changes }` | `{ id, name, size }` | A changed copy to print; closed like a document |
| `save_document` | `{ id, password, changes, isCopy, isAgain }` | The document, or `null` when cancelled | With `isCopy` the save dialog is shown and the document becomes the copy; otherwise its file is replaced. With `isAgain` a copy goes where the last one failed, without the dialog |
| `pick_picture` | none | Raw bytes, empty when cancelled | Shows the file dialog for pictures; at most 100 MB |
| `add_picture` | Raw bytes: the data, then the alpha channel; the header `picture` holds `{ document, id, width, height, isJpeg, isGray, alpha }` as JSON | `null` | Keeps the picture as temporary files until the document is closed; `alpha` is the number of bytes at the end |

The two commands for pictures are in `src/services/native/pictures.js` and
`src-tauri/src/commands/pictures.rs`. The data is a JPEG file or the pixels
compressed with Deflate, made in `src/services/marks/pictures.js`.

An object that stands for words of the page has `replaces`, the area whose
letters are taken out, and `own` when it is written with the font of the
file: the codes of its letters for each line.

Tests: `src-tauri/tests/marks.rs`, `src-tauri/tests/words.rs`,
`tests/e2e/review.spec.js`, `tests/e2e/edit.spec.js`,
`tests/e2e/edit-words.spec.js`; for fields `src-tauri/tests/forms.rs`,
`tests/e2e/forms.spec.js`.

### Unsaved work

JavaScript: `src/services/native/recovery.js`. Rust:
`src-tauri/src/commands/recovery.rs`. `edits` and `summary` are texts that
only the interface understands (`src/services/recovery/work.js`).

| Command | Input | Output | Notes |
|---|---|---|---|
| `keep_work` | `{ id, files, edits, summary }` | `null` | Writes down the work on a document, in place of what was kept before; `files` are the open documents that its added pages come from |
| `forget_work` | `{ id }` | `null` | Removes what is kept of a document |
| `list_work` | none | `[{ number, name, keptAt, summary }]` | The newest first. Only for the start: it closes all documents |
| `restore_work` | `{ number }` | `{ document, sources, pictures, edits, other }` | Opens the document as it was opened then. The work stays kept. `other` is another open document with the same file |
| `discard_work` | `{ numbers }` | `null` | Removes work that is not wanted |
| `read_picture` | `{ document, picture }` | Raw bytes: the data, then the alpha channel | A picture that was added to an open document |

Errors: `FILE_NOT_SAVED` when something cannot be written or removed; for
`restore_work` also those of reading a file. Tests:
`src-tauri/tests/recovery.rs`, `tests/e2e/recovery.spec.js`.

### Updates

JavaScript: `src/services/native/updates.js`. Rust:
`src-tauri/src/commands/updates.rs`. The settings `checkUpdates` (`null`
until the person was asked), `betaUpdates` and `skippedUpdate` are saved
with the others.

| Command | Input | Output | Notes |
|---|---|---|---|
| `load_updates` | none | `{ checkedAt, found, history }` | What is known already. Uses no network. Notes the running version in the history |
| `check_update` | `{ isAutomatic }` | `{ wasAsked, checkedAt, news }` | Asks GitHub. An automatic check is left out (`wasAsked` is false) without agreement or within a day of the last one. `news` is `{ version, size, publishedAt, changes }` or `null` |
| `download_update` | `{ onProgress }`, a channel for the number of bytes | `true`, or `false` when it was stopped | Downloads what was found and checks the signature |
| `stop_update` | none | `null` | Stops the download |
| `install_update` | none | `null` | Checks the signature again, installs and restarts. The interface asks about unsaved changes first |

Errors: `UPDATE_UNREACHABLE` without a useful answer, `UPDATE_NOT_VERIFIED`
for a wrong signature or files that contradict each other,
`UPDATE_NOT_INSTALLED`, `APP_NOT_INSTALLED` when a Mac runs the app from a
place that cannot be changed, `OTHER_COPY_RUNNING`. Tests:
`src-tauri/tests/updates.rs`, `tests/e2e/updates.spec.js`.

### New files from pages

JavaScript: `src/services/native/new-files.js`. Rust:
`src-tauri/src/commands/new_files.rs`. `Source` is
`{ id, password, changes }`: an open document with its changes. `pages` are
the numbers after these changes, from 1. A document is never changed here.

| Command | Input | Output | Notes |
|---|---|---|---|
| `pick_sources` | `{ isSeveral }` | `Opened` | Files that only give pages; closed like documents |
| `collect_pages` | `{ sources: [{ source, pages, title }], keepsBookmarks, name }` | `Opened`, empty when cancelled | Shows the save dialog, writes one new file and opens it |
| `divide_document` | `{ source, limit }` | Pages of each part | No part is larger than `limit` bytes, unless one page alone is |
| `parts_folder` | `{ id, isChoosing }` | Name of the folder | Can show the dialog for folders |
| `split_document` | `{ source, parts: [{ name, pages }] }` | Names of the files | Never replaces a file |

Tests: `src-tauri/tests/pages.rs`, `tests/e2e/organize.spec.js`,
`tests/e2e/organize-tools.spec.js`.

### Protection

JavaScript: `src/services/native/protection.js`. Rust:
`src-tauri/src/commands/new_files.rs`; the types are in
`src-tauri/src/helper/protection.rs`. Passwords are passed on and not kept.

| Command | Input | Output | Notes |
|---|---|---|---|
| `inspect_protection` | `{ id, password }` | `{ encryption, needsPassword, permissions, isOwner, mayChange }`, or `null` | `null` when the password does not fit |
| `protect_document` | `{ source, protection, name }` | `Opened`, empty when cancelled | `protection` is `{ password, permissions, ownerPassword }`. Shows the save dialog, writes a new file and opens it. Refused when the password does not allow it |
| `redact_document` | `{ source, redaction, name }` | `{ opened, removed, needsPictures }` | `redaction` is `{ places, flat, removesComments, removesMetadata, removesHidden }`. A place is `{ page, rect }` with the page in the new order. `flat` names pages that become pictures, `{ page, image }`, with an image from `add_picture`. When `needsPictures` lists pages, nothing was written. `removed` is `null` then, and when the save dialog was cancelled |
| `read_signatures` | `{ id, password }` | `{ signatures, revisions, hasMore }` | About the file as it was opened. Each signature has `integrity`, `identity`, `validity`, `stamping`, `changed` and more; `revision` is an index. A revision is the start of the file up to `end`. Nothing is asked on the internet. See `src-tauri/src/helper/signatures.rs` |

Tests: `src-tauri/tests/protection.rs`, `src-tauri/tests/redaction.rs`,
`src-tauri/tests/signatures.rs`, `src-tauri/src/helper/signatures/tests.rs`,
`tests/e2e/protect.spec.js`, `tests/e2e/redact.spec.js`,
`tests/e2e/signatures.spec.js`.

### Document properties

JavaScript: `src/services/native/properties.js`. Rust:
`src-tauri/src/commands/properties.rs`; the types are in
`src-tauri/src/helper/properties.rs`.

| Command | Input | Output | Notes |
|---|---|---|---|
| `read_fonts` | `{ id, password }` | `[{ name, kind, isEmbedded }]` | The fonts that the pages list, in the file as it was opened |
| `describe_document` | `{ source, description, name }` | `Opened`, empty when cancelled | `description` is `{ title, author, subject, keywords, packet, at }`. A word that is missing stays, an empty one is removed. `packet` is the whole new XMP packet; without it the file has none. Shows the save dialog, writes a new file and opens it. Refused when the password does not allow changes |

Tests: `src-tauri/tests/properties.rs`, `tests/e2e/properties.spec.js`.

### Text recognition

JavaScript: `src/services/native/recognition.js`. Rust:
`src-tauri/src/commands/recognition.rs`; the types are in
`src-tauri/src/recognition/` and `src-tauri/src/helper/recognized.rs`.
The interface calls `recognize_page` for each page and saves at the end.
Cancelling happens in the interface: it asks for no more pages and throws
away the answer for those that are being read.

| Command | Input | Output | Notes |
|---|---|---|---|
| `recognize_page` | Raw bytes: one for each pixel; the header `page` holds `{ width, height, dpi, languages, data }` as JSON | `[{ start, end, height, isFirst, words: [{ text, from, to, confidence }] }]` | `languages` has `english` and `bengali`; `data` is `fast` or `best`. Places are pixels from the upper left corner; `from` and `to` are parts of the line. Fails with `ENGINE_FAILED` after three minutes |
| `save_recognized` | `{ source, texts: [{ page, lines }], name }` | `Opened` and `file`, its number for `show_file`; empty and `null` when cancelled | Lines in the units of the page, without `isFirst` and `confidence`. Shows the save dialog, writes a new file and opens it |
| `save_text` | `{ id, name, text }` | `{ name, file }`, or `null` when cancelled | Shows the save dialog in the folder of the document; refuses an open document |

Tests: `src-tauri/tests/recognition.rs`, `tests/e2e/recognise.spec.js`.

### Export and conversion

JavaScript: `src/services/native/conversion.js`. Rust:
`src-tauri/src/commands/conversion.rs`, `src-tauri/src/office.rs` and
`src-tauri/src/helper/creating.rs`. PDF.js draws the images and reads the
text in the interface; text is saved with `save_text`.

| Command | Input | Output | Notes |
|---|---|---|---|
| `save_picture` | Raw bytes: a PNG or JPEG file; the header `about` holds `{ document, name }` as JSON with everything but ASCII escaped | `{ name, file }` | Writes into the folder of `parts_folder`. Never replaces a file; the name can become another one. `file` is a number for `show_file` |
| `show_file` | `{ file }` | `null` | Shows the file in the file manager. `FILE_NOT_FOUND` when it is gone |
| `open_file` | `{ file }` | `Opened` | Opens a document that was made since the start, also when it was closed since |
| `pick_material` | `{ material }` | `Opened` | `pictures`, `text` or `office`. The files are closed like documents |
| `create_document` | `{ id, pages, objects, name }` | `Opened`, empty when cancelled | `pages` are `{ width, height }` in points, `objects` are marks of the kinds `image` (from `add_picture`) and `textBox`. `id` is a file that it is made from. Shows the save dialog, writes a new file and opens it |
| `shrink_document` | `{ source, name }` | `{ opened, before, after }` | Asks where to save only when the copy is smaller; sizes are in bytes |
| `find_office` | `{ isChoosing }` | `true` when LibreOffice is there | Can let the person show it first; that place is remembered |
| `convert_office` | `{ id, name }` | `Opened` and `file`, as `save_recognized` | Shows the save dialog first. `OFFICE_NOT_FOUND`, or `OFFICE_FAILED`, also after ten minutes |
| `stop_office` | none | `null` | Ends LibreOffice; `convert_office` answers then |

Tests: `src-tauri/tests/conversion.rs`, `tests/e2e/export.spec.js`.

### Helper program

`ph-reader-helper` is started for one task. It gets one JSON request on
its standard input, `{ version: 10, work }`. `work.type` is `read` (marks of
a file), `write` (a changed version of a file), `collect` (new files from
pages), `divide` (where to split by size), `inspect` (how a file is
protected), `signatures` (checks them), `fonts` (lists them), `describe` (a
new file that says something else about itself), `redact` (a new file without some content), `recognize` (a
new file with unseen text on its pages), `create` (a new file from sizes of pages and
what is on them) or `shrink` (a smaller copy). It answers with one JSON object: `read` with the marks,
`written`, `divided` with the lengths, `protection`, `signatures`, `fonts`, `redacted` with what
was removed, `needsPictures` with pages, or `failed` with `problem` and `detail`. See `src-tauri/src/helper/mod.rs`.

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
| `last_page` | `{ id }` of an open document | number or `null` | The page where it was left; `null` when that is switched off |
| `leave_page` | `{ id, page }` | `null` | Writes the page down, only for a file on the list |

### Links and attachments

| Command | Input | Output | Notes |
|---|---|---|---|
| `open_link` | `{ url }` | `null` | Only `https`, `http` and `mailto`; the interface asks first |
| `save_attachment` | Raw bytes, name in the header `file-name` | `false` when cancelled | Shows the save dialog; refuses an open document |

### Printing

JavaScript: `src/services/native/printing.js`. Rust:
`src-tauri/src/commands/printing.rs`; the types `Printer`, `Abilities` and
`Ticket` are in `src-tauri/src/printing/mod.rs`. Sizes are in points of
1/72 inch and for upright paper. Only Windows prints this way.

| Command | Input | Output | Notes |
|---|---|---|---|
| `list_printers` | none | `[{ name, isDefault, state }]` | `state` is `ready`, `offline`, `paused` or `needsHelp`. `PRINTER_FAILED` on other systems |
| `describe_printer` | `{ printer, paper }` | `{ papers, paper, margins, hasBothSides, sides, mostCopies }` | `paper` is a number from `papers`, or `null` for the usual one. Can take some seconds in a network |
| `start_printing` | `{ ticket: { printer, paper, copies, sides, isGray, title } }` | Number of the job, or `null` when the person cancels a question of the printer | Throws away a job that has not ended |
| `print_sheet` | Raw bytes, four for each pixel; the header `sheet` holds `{ job, width, height, isTurned }` as JSON | `null` | One side of paper from edge to edge; at most 100 million pixels |
| `end_printing` | `{ job, isStopped }` | `null` | Gives the job to the printer, or throws it away |
| `open_printer_settings` | none | `null` | Opens the printers in Windows Settings |
| `window_paper` | `{ paper: { width, height } \| null }` | `{ width, height } \| null` | macOS only, else `null`: chooses the paper that the print window begins with, and tells which it has |

Tests: `src-tauri/tests/printing.rs`, `tests/e2e/print.spec.js`,
`src/services/print/print.test.js`.

### Window and menu

The interface also uses these commands of Tauri itself. The Rust tests
check that others, such as `set_size`, are refused.

-   `core:window`: close, close without asking again (`destroy`), minimize, toggle maximize, full screen, set the
    title, and move the window by its title bar. **JavaScript:**
    `controlWindow()` and `setWindowTitle()` in
    `src/services/native/window.js`.
-   `core:webview`: open the print window of the system; only macOS needs
    it, where Tauri answers `window.print()` with it.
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
| `DISK_FULL` | Native side | The disk has too little space; `space` has the free and the needed bytes |
| `FILE_CHANGED` | Native side | Another program changed the file since it was opened |
| `PDF_NOT_EDITABLE` | Native side | The engine cannot read this file |
| `ENGINE_FAILED` | Native side | The helper program is missing, crashed or took too long |
| `OUTPUT_NOT_VALID` | Native side | The new file was not right, so it was thrown away |
| `PRINTER_FAILED` | Native side | The printer is gone, or it or its driver did not do what it should |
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

### Database

-   Save reading progress
-   List recent files
-   Manage favorites
-   Manage collections

### Helper processes

-   A PDFium helper will use the same kind of protocol as the one above.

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
`CANCELLED` - `UPDATE_NOT_VERIFIED`

Do not expose stack traces or sensitive paths in user-facing messages.
Keep detailed diagnostics in privacy-safe local logs.
