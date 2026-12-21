# Ph Reader --- Development Roadmap

## Development Policy

Build a stable foundation before advanced PDF editing. Work phase by
phase. Do not promise a release date until estimates are based on tested
prototypes and dependency feasibility.

## Phase 0 --- Feasibility and Licensing

-   Confirm Tauri 2 integration.
-   Prototype PDF.js viewing.
-   Evaluate PDFium bindings and packaging on Windows/macOS.
-   Evaluate pdf-lib operation coverage.
-   Evaluate Tesseract installation and language data distribution.
-   Evaluate office conversion options.
-   Audit direct and transitive dependency licenses.
-   Record architecture decisions.

**Exit criteria:** supported engine choices, packaging risks, and
licensing are documented.

## Phase 1 --- Foundation

-   Initialize repository and MIT license.
-   Configure React, JavaScript, Tauri, Rust, and Tailwind.
-   Establish linting, formatting, and tests.
-   Create application shell and navigation.
-   Add theme and settings foundation.
-   Add SQLite migrations and repository layer.
-   Add logging and structured errors.
-   Add documentation templates.

**Exit criteria:** app launches on Windows and macOS development
environments; CI passes.

## Phase 2 --- Reader MVP

-   Open PDFs through native file picker.
-   Render with PDF.js.
-   Page navigation, zoom, scrolling, and layout modes.
-   Thumbnails, outline, and search.
-   Multiple tabs and recent files.
-   Print workflow.
-   Large-document performance tests.

**Exit criteria:** reader compatibility suite passes for the defined MVP
corpus.

## Phase 3 --- Safe Editing Foundation

-   Working-copy model.
-   Save As and atomic save workflow.
-   Capability detection.
-   Insert text and images.
-   Annotation creation and editing.
-   Undo/redo for supported operations.
-   Reopen and validate saved output.

**Exit criteria:** no source-file loss in failure-injection tests.

## Phase 4 --- Page Operations

-   Merge, split, extract, insert, reorder.
-   Rotate, crop, delete, duplicate.
-   Page numbering and watermarks.
-   Batch operations.

**Exit criteria:** page order and content validated by automated tests.

## Phase 5 --- OCR and Conversion

-   Tesseract integration.
-   English and Bengali language packs.
-   Searchable PDF generation.
-   Image export and text extraction.
-   Evaluate office conversion engine.
-   Document conversion fidelity tests.

**Exit criteria:** offline OCR and conversion limitations documented.

## Phase 6 --- Advanced Features

-   Forms.
-   Encryption and permissions.
-   Signature workflows.
-   True redaction.
-   Comparison.
-   Compression.
-   Attachment and metadata inspection.

**Exit criteria:** security review and feature-specific tests pass.

## Phase 7 --- Productivity and Recovery

-   Collections, favorites, tags.
-   Reading progress.
-   Editing snapshots.
-   Crash recovery.
-   Batch queue management.
-   Settings completion.

## Phase 8 --- Release Engineering

-   GitHub Actions build matrix.
-   Windows and macOS packaging.
-   Code signing and notarization planning.
-   Tauri updater signing.
-   Release metadata and changelog.
-   Dependency/SBOM audit.
-   Installation and update testing.

## Phase 9 --- Stable Release

-   Complete compatibility test suite.
-   Security audit.
-   Accessibility review.
-   Documentation audit.
-   Known limitations published.
-   Release Ph Reader 1.0.0 only when acceptance criteria pass.

## Post-1.0

Prioritize user feedback, compatibility improvements, performance,
additional languages, and advanced editing based on feasibility and
maintenance cost.
