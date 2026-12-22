# Ph Reader

**Ph Reader** is a free, open-source, privacy-focused desktop PDF reader
and editor for Windows 11 and macOS.

## Vision

Provide a professional desktop workspace for reading, creating, editing,
annotating, organizing, converting, securing, and managing PDF
documents.

## Project Status

Ph Reader is a planned project. Features must not be described as
implemented until code, tests, and documentation verify them.

Phase 0 (feasibility) and Phase 0.5 (UI/UX design) are complete. The
owner approved the complete design on 2026-12-22; it is in
`docs/design/`. No application code exists yet. Phase 1 starts when the
owner says so.

## Core Principles

-   Free to use; no mandatory subscription or account.
-   Offline-first and local document processing by default. No
    telemetry; automatic update checks only if the user agrees on first
    launch.
-   Protect original documents during editing.
-   Windows 11 25H2 or later (x64) and macOS 15 or later (Apple Silicon
    first; Intel as a Preview build). Windows 10 is not promised.
-   macOS builds are ad-hoc signed and are **not notarized or verified
    by Apple** (see `docs/decisions/0001-macos-signing-and-distribution.md`).
-   Public source repository and MIT license for Ph Reader's own code.
-   Third-party dependencies retain their respective licenses.
-   Every source module and public API must be documented.
-   Never claim universal PDF compatibility without testing.
-   English interface in 1.0, Bengali interface after 1.0; WCAG 2.2 AA
    accessibility target.
-   Realistic 1.0 scope: existing-text editing, digital signature
    creation, XFA, and Office round-tripping are post-1.0 (see
    `ROADMAP.md`).

## Planned Technology

-   Desktop: Tauri 2
-   UI: React and JavaScript (ES2022+) only, with JSDoc types checked
    by `checkJs` and runtime schema validation at IPC boundaries. No
    TypeScript.
-   Native backend: Rust
-   PDF viewing (display, text layer, search, links): Mozilla PDF.js
    (legacy build)
-   Native PDF content engine: PDFium (non-XFA build) via
    `pdfium-render`, running in a separate helper process
-   PDF structure, encryption, repair, validation: qpdf
-   Complex-script (Bengali) text shaping: HarfRust (after 1.0)
-   OCR: Tesseract command-line tool as a helper process (English and
    Bengali data included, English preselected)
-   Office conversion: an externally installed LibreOffice, if present
    (not bundled in 1.0)
-   Local metadata: SQLite
-   Styling: Tailwind CSS
-   Accessible UI primitives: React Aria Components (not installed yet)
-   Tests: Vitest, Playwright, Rust tests
-   CI/CD: GitHub Actions

All dependencies require a technical and license review before adoption.

## Repository Guide

-   `AGENTS.md`: mandatory AI development instructions.
-   `ARCHITECTURE.md`: system boundaries and architecture.
-   `FEATURES.md`: feature inventory and implementation status.
-   `ROADMAP.md`: phased development plan.
-   `DATABASE.md`: local database design.
-   `PDF_ENGINE.md`: PDF engine strategy and limitations.
-   `SECURITY.md`: security and privacy requirements.
-   `TESTING.md`: test strategy and release gates.
-   `API_REFERENCE.md`: native command and service documentation.
-   `BUILD_AND_RELEASE.md`: local builds, signing, and releases.
-   `CONTRIBUTING.md`: contribution workflow.
-   `TROUBLESHOOTING.md`: common development and user issues.
-   `THIRD_PARTY_LICENSES.md`: dependency license inventory.
-   `CHANGELOG.md`: release history.
-   `docs/modules/`: detailed feature specifications.
-   `docs/decisions/`: architecture decision records (ADRs).
-   `docs/phase-0/`: Phase 0 feasibility report.
-   `docs/phase-0.5/`: UI/UX design plan and screen inventory.
-   `LICENSE`, `NOTICE`: MIT licence and notices (copyright holder name
    pending confirmation).

## Development

Phase 1B (foundation) is under way. The app starts but cannot open
documents yet. How to build and test it is in `BUILD_AND_RELEASE.md`.

Read `AGENTS.md` and the relevant documentation before changing
anything. The UI/UX target is WCAG 2.2 AA. The 1.0 interface is in
English.
Build incrementally. A feature is complete only when implemented,
tested, documented, and verified on supported platforms.

## License

The Ph Reader project code is released under the MIT License (see
`LICENSE`). The project is individually owned. The copyright holder's
legal name is a placeholder (`[LEGAL NAME TO BE CONFIRMED]`) and must be
replaced before any public distribution. This does not relicense
third-party dependencies, which keep their own licences (see
`THIRD_PARTY_LICENSES.md` and `NOTICE`).
