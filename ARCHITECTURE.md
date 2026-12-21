# Ph Reader --- System Architecture

## 1. Goals

The architecture must provide cross-platform desktop behavior,
local-first document processing, safe PDF editing, modular feature
development, and testability.

## 2. High-Level Layers

1.  **Presentation layer:** React pages, panels, toolbars, dialogs,
    accessibility.
2.  **Application layer:** use cases, workflows, state coordination,
    validation.
3.  **PDF domain layer:** document model, page model, edit operations,
    annotations, capability detection.
4.  **Engine adapters:** PDF.js (display), PDFium (content), qpdf
    (structure/encryption), rustybuzz (text shaping), Tesseract (OCR),
    and optional external LibreOffice (conversion).
5.  **Native services:** Rust filesystem access, helper-process
    management, printing integration, update integration.
6.  **Persistence layer:** SQLite metadata, preferences, history, and
    job records.
7.  **Platform layer:** Windows/macOS integration, installer, signing,
    permissions.

## 2a. Engine Roles and Process Model

  Component    Role                                       Process
  ------------ ------------------------------------------ ---------------------------
  PDF.js       Display, text layer, search, links         Webview (sandboxed config)
  PDFium       Authoritative content edits, rendering     Separate helper process
               for native tasks, forms, annotations
  qpdf         Merge/split structure, encryption,         Separate helper process
               repair, structural validation
  rustybuzz    Shaping inserted complex-script text       Main Rust process (pure Rust)
  Tesseract    OCR                                        Separate helper process (CLI)
  LibreOffice  Office conversion, only if user-installed  External process
  SQLite       Metadata, preferences, drafts, indexes     Main Rust process

Rules:

-   PDF.js never saves documents. Its built-in editor is not used as a
    save path.
-   All edits are applied by the native engines to a working copy.
-   Helper processes use a versioned request/response protocol, a
    priority queue (visible page > thumbnails > batch), timeouts, and
    automatic restart on crash.
-   PDFium is not thread-safe; it is accessed only from its helper.
-   pdf-lib is not used (decision D3).

## 2b. Edit Operation Model

Every edit is a serialisable operation applied to a working copy. Undo
and redo replay operations from a snapshot. Saving applies the operation
log, writes to a temporary file, reopens and validates the output, then
commits it. This model is mandatory, not optional.

## 3. Architecture Rules

-   React components must not directly manipulate arbitrary local files.
-   Frontend-to-native calls must use narrow, validated Tauri commands.
-   Keep engine-specific APIs behind adapters.
-   Use the canonical document-operation model (section 2b) for every
    edit.
-   Do not assume PDF.js, PDFium, and qpdf support identical
    features.
-   Expensive operations must run off the UI thread.
-   Long tasks need cancellation, progress, and error reporting where
    feasible.
-   Use capability detection before enabling advanced operations.

## 4. Suggested Frontend Structure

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
    comparison/
    batch/
    compression/
    printing/
    history/
    file-manager/
    settings/
    updates/
  services/
  stores/
  hooks/
  utils/
  styles/
  locales/
```

## 5. Suggested Rust Structure

``` text
src-tauri/src/
  commands/
  services/
  pdf/
    adapters/
    capabilities/
    operations/
  database/
  filesystem/
  ocr/
  security/
  updater/
  errors/
  utils/
```

## 6. Document Lifecycle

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

## 7. State Management

UI state management library (Zustand is the candidate) is confirmed in
Phase 1 after design approval. Code is JavaScript only, with JSDoc
types checked by `checkJs`. Keep
document state, transient UI state, and persisted preferences distinct.
Avoid placing large binary PDF data in global UI state.

## 8. IPC and Errors

Define narrow command contracts. Describe every contract with JSDoc on
the JavaScript side and typed structs on the Rust side, and validate it
at runtime with a schema on both sides. Validate all inputs. Return structured
success/error results. Do not expose unrestricted shell execution or
arbitrary filesystem APIs to the webview.

## 8a. Annotation Source of Truth

The saved PDF is the source of truth for saved annotations. SQLite may
hold unsaved drafts, search indexes, and metadata only (decision D13).

## 8b. Platform Targets

Windows 11 x64 first; Windows ARM64 evaluated separately. macOS with
ad-hoc signing (ADR 0001); minimum version and Intel support set in
Phase 1A. WebView2 (Chromium) and WKWebView (WebKit) differ; PDF.js 6.x
requires Safari 18 / WebKit 18 or later on macOS.

## 9. Performance

-   Render visible pages first.
-   Virtualize page lists.
-   Cache thumbnails with bounded storage.
-   Release engine resources on document close.
-   Avoid retaining duplicate full-page bitmaps unnecessarily.
-   Provide configurable limits for memory-intensive operations.

## 10. Architecture Decision Records

For major decisions, create `docs/decisions/NNNN-title.md` describing
context, decision, alternatives, consequences, and date. Index:
`docs/decisions/README.md`.
