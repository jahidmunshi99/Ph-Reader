# Changelog

All notable changes to Ph Reader should be documented here.

The project follows Semantic Versioning.

## \[Unreleased\]

### Added

-   Initial project documentation package.
-   Phase 0 feasibility report (`docs/phase-0/`).
-   Phase 0 decision record and ADRs 0001--0002 (`docs/decisions/`).
-   MIT `LICENSE` and `NOTICE` with a placeholder copyright holder.
-   Phase 0.5 UI/UX design plan and screen inventory (`docs/phase-0.5/`).
-   Proposed DCO contribution policy (ADR 0003, not yet in effect).
-   Approved design: design system, navigation, components,
    accessibility and 24 screen specifications (`docs/design/`), ADRs
    0004--0005.
-   Phase 1A results: platform requirements and technical choices (ADR
    0006).
-   First application code: Tauri 2 window, React interface, checked
    native calls, English texts in language files, and automatic checks
    and builds for Windows and macOS. It cannot open documents yet.
-   Design parts from the approved design system: colours for the light,
    dark and high-contrast themes, buttons, choices, fields, messages,
    dialog and progress.
-   Main window: title bar, menus (the system menu bar on macOS), tabs,
    workspace rail, Jobs panel, Home, command palette, keyboard shortcuts
    and About. Commands that are not built yet are shown as unavailable
    with the reason.
-   Settings page with search: theme, reduced motion, privacy, keyboard
    shortcuts and where the files are. Settings are kept in SQLite, and
    the app also starts when that file is damaged, newer or read-only.
-   Error log on this computer only, at most 1 MB, without document text.

### Changed

-   All documents say what is built and what is still a plan
    (2026-12-23).
-   The title bar and menu bar have the dark colour of the workspace rail,
    and the command palette opens in the middle of the window.
-   The logo, an open book, as the icon of the app and of the Windows
    installer, in the title bar on Windows, and in About
    (`docs/design/LOGO.md`).
-   Home is only on the rail. The tab row begins next to the rail and is
    hidden while no tab is open.
-   English first: 1.0 has an English interface only, Bengali follows
    after 1.0 (ADR 0007).
-   HarfRust replaces rustybuzz; PDF.js legacy build; minimum Windows 11
    25H2 and macOS 15; Intel Mac as a Preview (ADR 0006).
-   Documentation updated for Phase 0 decisions: Windows 11 x64 target,
    ad-hoc signed macOS distribution, pdf-lib replaced by qpdf, PDFium
    helper process, rustybuzz, Tesseract helper, external LibreOffice,
    JavaScript-only with JSDoc and `checkJs`, Phase 0.5 added to the
    roadmap, 1.0 vs post-1.0 scope.
-   Owner review round 2: open items resolved (Windows Preview/Beta
    signing, mockup format, WCAG 2.2 AA, Bengali default, 1.0 baseline);
    current ad-hoc macOS distribution separated from a possible future
    notarized option; ARCHITECTURE.md restructured to remove duplication.

### Fixed

-   Alt with the left and right arrow keys now goes to the menu bar on
    Windows, and the menu that has the focus can be seen.

### Security

-   Not applicable.

## \[1.0.0\] --- Not released

The first stable release will be recorded here only after the release
acceptance criteria are met.
