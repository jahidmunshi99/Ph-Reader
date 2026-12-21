# Ph Reader

**Ph Reader** is a free, open-source, privacy-focused desktop PDF reader
and editor for Windows and macOS.

## Vision

Provide a professional desktop workspace for reading, creating, editing,
annotating, organizing, converting, securing, and managing PDF
documents.

## Project Status

Ph Reader is a planned project. Features must not be described as
implemented until code, tests, and documentation verify them.

## Core Principles

-   Free to use; no mandatory subscription or account.
-   Offline-first and local document processing by default.
-   Protect original documents during editing.
-   Windows and macOS support.
-   Public source repository and MIT license for Ph Reader's own code.
-   Third-party dependencies retain their respective licenses.
-   Every source module and public API must be documented.
-   Never claim universal PDF compatibility without testing.

## Planned Technology

-   Desktop: Tauri 2
-   UI: React and JavaScript (ES2022+)
-   Native backend: Rust
-   PDF viewing: Mozilla PDF.js
-   Native PDF operations: PDFium, where suitable
-   PDF creation/manipulation: pdf-lib, where suitable
-   OCR: Tesseract
-   Local metadata: SQLite
-   Styling: Tailwind CSS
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

## Development

Read `AGENTS.md` and the relevant documentation before changing code.
Build incrementally. A feature is complete only when implemented,
tested, documented, and verified on supported platforms.

## License

The Ph Reader project code is intended to be released under the MIT
License. Add the standard MIT license text to `LICENSE` and the
copyright holder/year before public distribution. This statement does
not relicense third-party dependencies.
