# PhReader --- System Architecture

Status on 2026-12-23: the foundation exists (window, menus, commands,
settings, database, log), reading PDF files with PDF.js, and marks and
comments written by a helper program with qpdf. Tesseract recognizes text
(ADR 0014), and a LibreOffice that the person installed converts office
files (ADR 0015). Words that a page already has are
replaced with qpdf as well (ADR 0020). Sections 6 and 7 list what exists. Binding decisions
are recorded in `docs/decisions/` (see `0000-phase-0-decision-record.md`);
this document must stay consistent with them.

## 1. Goals

The architecture must provide cross-platform desktop behavior,
local-first document processing, safe PDF editing, modular feature
development, and testability.

## 2. High-Level Layers

1.  **Presentation layer:** React (JavaScript only) pages, panels,
    toolbars, dialogs, accessibility.
2.  **Application layer:** use cases, workflows, state coordination,
    validation.
3.  **PDF domain layer:** document model, page model, edit operations,
    annotations, capability detection.
4.  **Engine adapters:** PDF.js, PDFium, qpdf, Tesseract, HarfRust
    (after 1.0), and an optional external LibreOffice (roles in section 3).
5.  **Native services:** Rust filesystem access, helper-process
    management, printing integration, update integration.
6.  **Persistence layer:** SQLite metadata, preferences, history, and
    job records.
7.  **Platform layer:** Windows/macOS integration, installer, signing,
    permissions (section 11).

## 3. Engine Roles and Process Model

  Component    Role                                       Runs in
  ------------ ------------------------------------------ ---------------------------------
  PDF.js       Display, text layer, search, links         Webview (eval and scripting off)
  PDFium       Authoritative content edits; rendering     Separate helper process
               for native tasks; forms
  qpdf         Marks and comments (ADR 0008);             Separate helper process
               pages, merge/split (ADR 0009); encryption,
               repair, structural validation
  HarfRust     Shaping inserted complex-script text,      Main Rust process (pure Rust)
               after 1.0
  Tesseract    OCR (ADR 0014)                             Separate process for each page
  LibreOffice  Office conversion, only if user-installed  External process (never bundled)
  SQLite       Metadata, preferences, drafts, indexes     Main Rust process

Rules:

-   PDF.js never saves documents. Its built-in editor is not used as a
    save path.
-   All edits are applied by the native engines to a working copy.
-   PDFium uses the non-XFA build and is accessed only from its helper
    process, because it is not thread-safe.
-   Helper processes use a versioned request/response protocol, a
    priority queue (visible page > thumbnails > batch), timeouts, and
    automatic restart on crash.
-   Engine-specific APIs stay behind adapters. Do not assume PDF.js,
    PDFium, and qpdf support identical features.

## 4. Edit Operation Model

Every edit is a serialisable operation applied to a working copy. Undo
and redo replay operations from a snapshot. Saving applies the operation
log, writes to a temporary file, reopens and validates the output, then
commits it. This model is mandatory for every edit.

As built for marks: the native side keeps the file as it was opened, the
interface keeps the list of changes (`src/stores/edits-store.js`) and works
out the marks from both (`src/services/marks/replay.js`). Saving always
applies the whole list to the file as it was opened, so undo also works
after saving. PDF.js goes on showing the opened file; marks that changed
are hidden in it and drawn by the interface.

New objects on a page (Edit) use the same list and the same model as marks;
they have a field `box` with the space of their page. The native side gets
only how they are at the end and in which order. It puts each one into the
page as a drawing of its own (`src-tauri/src/helper/objects.rs`), after the
old content, which it does not change.

The order of the pages (Organize) is one operation of the same list. Pages
have lasting numbers: those of the opened file, then the added ones, and
marks keep the number of their page. `src/services/pdf/arranged.js` shows
the opened files as one document in the new order, so the reader, search
and headings need not know about it. The helper first adds the pages, then
writes marks and objects, and arranges the pages last
(`src-tauri/src/helper/pages.rs`). Extracting, combining and splitting
collect pages of documents, with their changes, into new files
(`src-tauri/src/helper/collecting.rs`).

Headers, page numbers and watermarks are in the same list. The interface
works out what they draw on each page (`src/services/stamps/`), shows it
over the pages, and gives the same drawings to the helper
(`src-tauri/src/helper/stamps.rs`), which also keeps the settings in the
file (ADR 0011).

What is filled in on a form is in the list too. PDF.js reads the fields
(`src/services/pdf/forms.js`), the interface works out where each word
goes (`src/services/forms/fields.js`), and the helper writes the values
and draws the words there (`src-tauri/src/helper/forms.rs`, ADR 0012).

Because everything is in this list, unsaved work can be kept: the list, the
file as it was opened, and the added pictures and files are written to a
folder of the app (`src-tauri/src/recovery.rs`). After a crash the list is
read back and applied to the kept file (`src/stores/recovery-store.js`,
ADR 0017).

## 5. Architecture Rules

-   React components must not directly manipulate arbitrary local files.
-   Frontend-to-native calls must use narrow, validated Tauri commands
    (section 9).
-   Expensive operations must run off the UI thread.
-   Long tasks need cancellation, progress, and error reporting where
    feasible.
-   Use capability detection before enabling advanced operations.

## 6. Frontend Structure

JavaScript (`.js`/`.jsx`) only; no TypeScript files. Today:

``` text
src/
  main.jsx            start: settings, language, crash screen
  app/                window, workspaces, platform
    commands/         every command, its shortcut and its reason when it
                      cannot run; menus, palette and keys all use this list
  components/
    common/           buttons, choices, fields, dialog, messages, progress
    layout/           title bar, menu bar, tab bar, tool list, palette, panel
  features/           home, reader, review, edit, organize, properties, settings, help, jobs, problems
  services/native/    the only place that calls Rust; checks every answer
  services/pdf/       the only place that knows PDF.js
  stores/             window, settings, documents, search and recent files
  hooks/  utils/  styles/  assets/
  locales/en/         all texts of the interface
```

Planned folders are added with their feature. Folders marked
(post-1.0) are placeholders for features outside the 1.0 scope and are
not created until those features are approved.

``` text
src/
  app/
  components/
    common/
    dialogs/
    layout/
    toolbar/
  features/
    reader/
    editor/
    annotations/
    pages/
    bookmarks/
    search/
    ocr/
    conversion/
    security/
    signatures/
    forms/
    printing/
    settings/
    updates/
    jobs/
    comparison/     (post-1.0)
    history/        (post-1.0)
    file-manager/   (post-1.0)
  services/
  stores/
  hooks/
  utils/
  styles/
  locales/
```

The planned names are a guide; the approved design in `docs/design/`
decides the parts of the interface.

## 7. Rust Structure

Today:

``` text
src-tauri/
  migrations/         changes of the tables, in order
  capabilities/       what the window may call
  src/
    lib.rs            start, window, list of commands
    one_window.rs     a second start on Windows
    bin/              the helper program
    commands/         app_info, settings, log_problem, documents, marks,
                      new files, recent, links, attachments, recovery,
                      updates
    documents.rs      open files, known to the interface by a number;
                      saving and new files
    recovery.rs       the folder with unsaved work
    updates.rs        finding, downloading and installing new versions
    helper/           what the helper does, and how the app starts it
    database/         opening, repair, settings, recent files
    errors/           stable error codes
    logging.rs        local log
```

The window is opened by `open_window()` and not by Tauri itself. On
Windows a copy of the app that hangs keeps the folder of its web view
locked, so after a few tries the app uses a spare folder.

The app keeps to one window (ADR 0019). On Windows `one_window.rs` gives the
files of a second start to the running copy, and asks up to four times; on macOS the system sends them.
Both end in `hand_over()` in `commands/documents.rs`. Two copies can still
run when one hangs, and share the database.

Planned:

``` text
src-tauri/src/
  commands/
  services/
  helpers/          (PDFium, qpdf, Tesseract process management)
  pdf/
    adapters/
    capabilities/
    operations/
  text_shaping/
  database/
  filesystem/
  ocr/
  security/
  errors/
  utils/
```

## 8. Document Lifecycle

1.  User selects a file through an approved file picker.
2.  Native layer validates access and basic file information.
3.  PDF adapter opens the document.
4.  Capability detection identifies encryption, signatures, forms,
    attachments, and unsupported features where possible.
5.  Reader renders pages progressively.
6.  User edits a working copy or creates an explicit output.
7.  Save operation writes to a temporary destination.
8.  Output is reopened and validated.
9.  Final file is committed safely; source remains intact unless the
    user explicitly chooses replacement.

## 9. IPC, Types, and Errors

-   Define narrow command contracts.
-   Describe every contract with JSDoc on the JavaScript side (checked
    with `checkJs`) and typed structs on the Rust side.
-   Validate every contract at runtime with a schema on both sides.
-   Return structured success/error results with stable error codes
    (see `API_REFERENCE.md`).
-   Do not expose unrestricted shell execution or arbitrary filesystem
    APIs to the webview.
-   Avoid passing large binary data through JSON IPC.

## 10. State and Persistence

-   UI state library: Zustand.
-   Keep document state, transient UI state, and persisted preferences
    distinct. Avoid placing large binary PDF data in global UI state.
-   The saved PDF is the source of truth for saved annotations. SQLite
    holds only search indexes and metadata; unsaved work is kept in files
    beside it (ADR 0017).

## 11. Platform Targets

-   Windows 11 25H2 x64 is the minimum. Windows 10 is not promised. Windows ARM64 is
    evaluated separately.
-   macOS 15 is the minimum. Apple Silicon first; Intel is a separate
    build labelled Preview (ADR 0006).
-   Only the PDF helper has the entitlement to load its own library on
    macOS. The build signs it in a separate step.
-   macOS distribution is ad-hoc signed and not notarized (ADR 0001).
-   WebView2 (Chromium) and WKWebView (WebKit) behave differently;
    use the PDF.js legacy build, because the modern build draws nothing
    on macOS 15.
-   Menu bar: the system menu on macOS, the app's own menu bar on
    Windows.

## 12. Performance

-   Render visible pages first.
-   Virtualize page lists.
-   Cache thumbnails with bounded storage.
-   Release engine resources on document close.
-   Avoid retaining duplicate full-page bitmaps unnecessarily.
-   Provide configurable limits for memory-intensive operations.

## 13. Architecture Decision Records

For major decisions, create `docs/decisions/NNNN-title.md` describing
context, decision, alternatives, consequences, and date. Index:
`docs/decisions/README.md`.
