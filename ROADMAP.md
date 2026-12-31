# PhReader --- Development Roadmap

## Development Policy

Build a stable foundation before advanced PDF editing. Work phase by
phase. Do not promise a release date until estimates are based on tested
prototypes and dependency feasibility.

Phase gates are mandatory:

-   No application code, spike code, or functional prototype before the
    project owner explicitly approves the complete UI/UX design
    (Phase 0.5).
-   No phase starts without the owner's explicit approval of the
    previous phase.
-   Decisions are recorded in `docs/decisions/`.

## Phase 0 --- Feasibility and Licensing (complete)

Desk research only, no code.

-   Repository and documentation review.
-   Technology stack evaluation (Tauri 2, React/JavaScript, Rust, PDF.js,
    PDFium, qpdf, Tesseract, SQLite).
-   Candidate licence audit of direct dependencies.
-   PDF editing, PDFium integration, and platform/signing research.
-   Feasibility report: `docs/phase-0/FEASIBILITY_REPORT.md`.
-   Decision record: `docs/decisions/0000-phase-0-decision-record.md`.

**Exit criteria (met 2026-12-21):** engine choices, packaging risks,
and licensing documented; owner decisions D1--D16 recorded. Remaining
open items are listed in the decision record.

Items that originally required prototypes in Phase 0 (PDF.js viewing,
PDFium packaging, Tesseract builds) were moved to Phase 1A because no
code is allowed before design approval (decision D1).

## Phase 0.5 --- Complete UI/UX Design (complete)

No application code. Documentation and non-functional visual mockups
only.

-   Complete screen and workflow inventory.
-   At least three genuinely different design alternatives for every
    major screen (different layout, interaction patterns, navigation,
    and information architecture, not just colours).
-   Visual mockups for each alternative in light and dark themes and at
    the supported window sizes.
-   Design system: colours, typography (Latin and Bengali), spacing,
    icons, controls, forms, dialogs, menus, notifications, panels, PDF
    workspace, and component specifications.
-   Evaluation of Radix UI vs React Aria (decision D14).
-   Accessibility target and keyboard model.
-   Owner feedback, revisions, and final selection.
-   Documentation of the approved design in `docs/design/`.

Plan: `docs/phase-0.5/UI_UX_DESIGN_PLAN.md`. Mockup production starts
only after the owner explicitly approves the final design plan. All 24
major screens receive three alternatives from three consistent design
directions; the owner may select a whole direction or mix alternatives.
Mockups are static, non-functional PNG/SVG exports (static HTML/CSS
sources allowed, no JavaScript or React), stored outside application
source directories.

**Done 2026-12-22:** the owner approved the complete design (ADR 0004).

**Exit criteria:** the owner explicitly approves the complete design
system and every major screen. Approval of one screen does not approve
the others.

## Phase 1 --- Technical Validation and Foundation

Phase 0.5 was approved on 2026-12-22. Phase 1A is complete. The
owner started Phase 1B on 2026-12-22.

### Phase 1A --- Technical validation (complete)

**Done 2026-12-22:** results and platform requirements are in ADR 0006,
the language decision in ADR 0007. The test code was not merged.

-   Validate Tauri 2 on Windows 11 x64 and macOS.
-   Research the minimum Windows 11 build, the minimum macOS version,
    and Intel Mac compatibility; present findings and trade-offs to the
    owner before the platform requirements are approved.
-   Validate PDF.js rendering in WebView2 and WKWebView.
-   Validate the PDFium helper process, packaging, and signing.
-   Validate qpdf and Tesseract helper packaging.
-   Validate macOS ad-hoc signing, first launch, and in-app updates
    (ADR 0001).
-   Record results as ADRs.

### Phase 1B --- Foundation (complete)

**State on 2026-12-23:** all parts below are built and merged, and the
automatic checks pass. It was tested by hand on a Windows 11 PC, with NVDA,
and on an Apple M2 Mac. `TESTING.md`, section 7, lists the results and the
steps that nobody has done yet.

-   Configure React, JavaScript (JSDoc + `checkJs`), Tauri, Rust, and
    Tailwind.
-   Establish linting, formatting, and tests.
-   Create the application shell and navigation from the approved
    design.
-   Add theme and settings foundation.
-   Add SQLite migrations and repository layer.
-   Add logging and structured errors.
-   Add documentation templates.

**Exit criteria:** app launches on Windows 11 and macOS development
environments; CI passes.

## Phase 2 --- Reader MVP (current)

The owner started this phase on 2026-12-23.

**State on 2026-12-23:** all parts below are built, and the compatibility
suite passes (`docs/modules/reader/overview.md`). It was tested by
hand on Windows 11 and an M2 Mac; the results and what was not tried are
in `TESTING.md`, section 7.

-   Open PDFs through native file picker.
-   Render with PDF.js.
-   Page navigation, zoom, scrolling, and layout modes.
-   Thumbnails, outline, and search.
-   Multiple tabs and recent files.
-   Large-document performance tests.

**Exit criteria:** reader compatibility suite passes for the defined MVP
corpus.

## Phase 3 --- Safe Editing Foundation (built)

Started by the owner on 2026-12-23, merged on 2026-12-24. Built: the operation log with undo,
safe saving, the Review workspace with marks and comments, and the Edit
workspace with new text, images, shapes and overlays.

-   Working-copy model and mandatory operation log (undo/redo by replay).
-   Save As and atomic save workflow.
-   Capability detection.
-   Insert text (Latin script in 1.0), images, and shapes.
-   Annotation creation and editing (saved PDF is the source of truth).
-   Reopen and validate saved output.

**Exit criteria:** no source-file loss in failure-injection tests.

## Phase 4 --- Page Operations (in progress)

Started by the owner on 2026-12-24. Built and merged: moving, turning, deleting,
inserting, replacing and extracting pages, combining and splitting files.
Built and merged: duplicate, crop, page numbers, headers and footers,
watermarks. Not built: batch operations.

-   Merge, split, extract, insert, reorder.
-   Rotate, crop, delete, duplicate.
-   Page numbering, headers/footers, and watermarks.
-   Batch operations.

**Exit criteria:** page order and content validated by automated tests.

## Phase 5 --- Printing

-   A choice of pages, then the print window of the system, was built
    early, in Phase 2, at the owner's request. The full dialog followed on
    2026-12-25 and is merged. Paper and real printers were not tried yet.
-   Native print module for Windows; on macOS the print window of the
    system (ADR 0016).
-   Print preview, scaling, page ranges, annotations on/off.

**Exit criteria:** print output verified on physical and PDF printers on
both platforms.

## Phase 6 --- OCR and Conversion

Text recognition was started on 2026-12-24, after the owner asked to go on
with the remaining work, and is merged. Conversion, export and making files
smaller (from Phase 7) followed on the same day and are merged.

-   Tesseract helper integration.
-   English and Bengali language data, English preselected.
-   Searchable PDF generation.
-   Image export and text extraction.
-   Detection of an installed LibreOffice for office conversion.
-   Conversion fidelity tests.

**Exit criteria:** offline OCR and conversion limitations documented.

## Phase 7 --- Advanced Features (security review gate)

The owner started passwords and permissions, and then redaction, on
2026-12-24. Form filling and signatures followed on the same day. All four are built and merged. The
other parts have not been started.

-   Form filling.
-   Encryption and permissions (qpdf).
-   Signature verification and visual signature annotations.
-   True redaction (scoped; independently tested).
-   Basic optimisation (qpdf); built with Phase 6.
-   Attachment and metadata inspection.

**Exit criteria:** security review and feature-specific tests pass.

## Phase 8 --- Productivity and Recovery

Recovery of unsaved work was started on 2026-12-25, as the next of the
remaining approved screens, and is merged. Reading progress (the last
page of recent files) and the rest of Settings (S20) followed on
2026-12-26 and are merged. The queue is not started.

-   Reading progress.
-   Crash recovery and autosave.
-   Batch queue management.
-   Settings completion.

## Phase 9 --- Release Engineering

The parts that the first Preview needs were built early, after Phase 2,
at the owner's request: checksums, licence texts, and a workflow that
makes a draft of a release (`BUILD_AND_RELEASE.md`). Updates from inside
the app (S21) were started on 2026-12-25 and are merged; the question
at the first start (S02) followed on 2026-12-26 and is merged.

-   GitHub Actions build matrix (Windows 11 x64, macOS).
-   Windows packaging (NSIS per-user installer). Unsigned Preview/Beta
    releases allowed if needed for SignPath Foundation eligibility;
    signing in place before stable 1.0 (paid certificate only with
    explicit owner approval).
-   macOS ad-hoc signed DMG/ZIP with documented manual installation
    (ADR 0001).
-   Tauri updater signing; first-launch update-check consent.
-   Release metadata, checksums, and changelog.
-   Dependency/SBOM audit.
-   Installation and update testing.

## Phase 10 --- Stable Release

-   Complete compatibility test suite.
-   Security audit.
-   Accessibility review.
-   Documentation audit.
-   Known limitations published.
-   Copyright holder's legal name confirmed in `LICENSE` and `NOTICE`
    (required before the first public release, including previews).
-   Release PhReader 1.0.0 only when acceptance criteria pass.

## 1.0 Scope (accepted as the planning baseline, subject to technical validation)

In 1.0: reader (tabs, view modes, thumbnails, outline, search, links,
attachment list, properties, print), annotations, page management,
merge/split, add text/images/shapes, change words of a page (taken in on
2026-12-31, ADR 0020), form filling, password open and
encrypt/decrypt, OCR (English and Bengali) with searchable output,
image/text export, scoped redaction, signature verification and visual
signature annotations, light/dark themes, English UI,
installers and signed updates.

## Post-1.0

Not in 1.0 unless separately approved: digital signature creation, XFA, and Office round-tripping.

-   Bengali interface and Bengali digits (ADR 0007).
-   Inserting Bengali text, shaped with HarfRust (ADR 0007).
-   Correct search and copy of Bengali text in browser-made PDFs.
-   Moving the text after changed words along, and changing pictures that a
    file already has.
-   Digital signature creation (decision D8).
-   Form field designer.
-   Office conversion improvements; bundled converter only if approved.
-   Document comparison.
-   Advanced compression and image downsampling.
-   Collections, favorites, and tags.
-   Version snapshots and restore.
-   XFA forms (currently shown as unsupported).
-   Windows ARM64 (evaluated separately).
-   Additional OCR languages and UI languages.

Prioritize user feedback, compatibility improvements, performance, and
advanced editing based on feasibility and maintenance cost.
