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
4.  **Engine adapters:** PDF.js, PDFium, pdf-lib, OCR, and optional
    conversion tools.
5.  **Native services:** Rust filesystem access, process management,
    printing integration, update integration.
6.  **Persistence layer:** SQLite metadata, preferences, history, and
    job records.
7.  **Platform layer:** Windows/macOS integration, installer, signing,
    permissions.

## 3. Architecture Rules

-   React components must not directly manipulate arbitrary local files.
-   Frontend-to-native calls must use narrow, validated Tauri commands.
-   Keep engine-specific APIs behind adapters.
-   Use a canonical internal document-operation model where practical.
-   Do not assume PDF.js, PDFium, and pdf-lib support identical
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

Use Zustand or another approved state solution for UI state. Keep
document state, transient UI state, and persisted preferences distinct.
Avoid placing large binary PDF data in global UI state.

## 8. IPC and Errors

Define narrow command contracts. Validate all inputs. Return structured
success/error results. Do not expose unrestricted shell execution or
arbitrary filesystem APIs to the webview.

## 9. Performance

-   Render visible pages first.
-   Virtualize page lists.
-   Cache thumbnails with bounded storage.
-   Release engine resources on document close.
-   Avoid retaining duplicate full-page bitmaps unnecessarily.
-   Provide configurable limits for memory-intensive operations.

## 10. Architecture Decision Records

For major decisions, create `docs/decisions/NNNN-title.md` describing
context, decision, alternatives, consequences, and date.
