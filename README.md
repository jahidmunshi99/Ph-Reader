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

Current phase: **Phase 0.5 — UI/UX design preparation** (Phase 0
feasibility complete; see `docs/decisions/0000-phase-0-decision-record.md`).
No application code may be written until the complete UI/UX design is
explicitly approved by the project owner. The final design is in
`docs/phase-0.5/final-design/` and waits for that approval.

## Core Principles

-   Free to use; no mandatory subscription or account.
-   Offline-first and local document processing by default. No
    telemetry; automatic update checks only if the user agrees on first
    launch.
-   Protect original documents during editing.
-   Windows 11 (x64) and macOS support (Apple Silicon first; Intel not
    excluded). Windows 10 is not promised.
-   macOS builds are ad-hoc signed and are **not notarized or verified
    by Apple** (see `docs/decisions/0001-macos-signing-and-distribution.md`).
-   Public source repository and MIT license for Ph Reader's own code.
-   Third-party dependencies retain their respective licenses.
-   Every source module and public API must be documented.
-   Never claim universal PDF compatibility without testing.
-   English and Bengali interfaces (Bengali by default on Bengali-locale
    systems); WCAG 2.2 AA accessibility target.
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
-   Native PDF content engine: PDFium (non-XFA build) via
    `pdfium-render`, running in a separate helper process
-   PDF structure, encryption, repair, validation: qpdf
-   Complex-script (Bengali) text shaping: rustybuzz
-   OCR: Tesseract command-line tool as a helper process (English and
    Bengali first)
-   Office conversion: an externally installed LibreOffice, if present
    (not bundled in 1.0)
-   Local metadata: SQLite
-   Styling: Tailwind CSS
-   Accessible UI primitives: Radix UI or React Aria, evaluated in
    Phase 0.5 (not yet adopted)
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

Read `AGENTS.md` and the relevant documentation before changing
anything. The UI/UX target is WCAG 2.2 AA, with English and Bengali
interfaces.
Build incrementally. A feature is complete only when implemented,
tested, documented, and verified on supported platforms.

## License

The Ph Reader project code is released under the MIT License (see
`LICENSE`). The project is individually owned. The copyright holder's
legal name is a placeholder (`[LEGAL NAME TO BE CONFIRMED]`) and must be
replaced before any public distribution. This does not relicense
third-party dependencies, which keep their own licences (see
`THIRD_PARTY_LICENSES.md` and `NOTICE`).
