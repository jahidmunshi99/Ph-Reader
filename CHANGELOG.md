# Changelog

All notable changes to PhReader should be documented here.

The project follows Semantic Versioning.

## \[Unreleased\]

## \[0.4.0\] --- 2026-12-31 (Preview)

Notes for users: `docs/releases/0.4.0.md`.

### Added

-   Edit changes words that a page already has. The lines that can be
    changed have a faint outline; a click opens one, and the new words stand
    in its place in the same font, size and colour. Saving takes the old
    letters out of the page and leaves the rest as it was. When the font of
    the file lacks a letter, a similar font is used and a notice says so.
-   A menu on the pages in Organize, with the right mouse button or the
    menu key: Insert, Duplicate, Rotate and Delete.
-   Settings have a section Print: the printer, copies, sides, paper,
    orientation, size, comments, pages per sheet and black and white that
    the print dialog starts with.
-   A message in the window when an automatic check finds a new version,
    with a button that shows what is new. Until now only Settings and the
    Help menu were marked.

### Changed

-   Inserting pages from a file asks whether they come before or after the
    page.
-   The print dialog has a box for the page range that can always be typed
    in, and a plain choice between one side and both sides.
-   Settings show only the section that was chosen, not all in one long
    page. The search still finds settings of all sections.

### Fixed

-   Several PDFs opened together on Windows could come up in windows of
    their own. A copy that gets no answer now asks the running one again,
    up to four times, before it opens a window (ADR 0019).

## \[0.3.0\] --- 2026-12-31 (Preview)

Notes for users: `docs/releases/0.3.0.md`.

### Added

-   A full print dialog with a preview: paper, orientation, size, several
    pages on a sheet, with or without comments, and black and white. On
    Windows also printer, copies and both sides, without a second window;
    the print dialog of Windows can still be used. On a Mac the print
    window of the system follows, with the chosen paper.
-   Unsaved work is kept on this computer. After a crash, Home lists it with
    what was changed and when, and brings it back with Restore. Nothing is
    kept of files with a password or of marks for redaction, and it can be
    switched off in Settings.
-   Updates from inside the app: it shows what is new, downloads it, checks
    its signature, asks about unsaved changes and starts the new version.
    Settings has automatic checks, once a day and off at first, beta
    versions, and the versions that ran on this computer.
-   A welcome card at the first start: the theme, whether to look for
    updates once a day (never ticked in advance, with what is sent), and the
    way to become the default app for PDF files. Files open without it.
-   A recent file opens at the page where it was left. Settings can switch
    that off, which also forgets the pages.
-   More settings: spacing of rows, the colour around the pages, zoom and
    page view of files that are opened, marking links, and opening web
    links without a question.
-   A failed saving can be tried again or done somewhere else from its
    message, and a full disk is named with the space that is needed.
-   On Windows a PDF that is opened in Explorer while PhReader runs opens in
    a new tab of the same window. Before, a second window started.
-   On a Mac, PDFs can be opened with PhReader from Finder: with "Open
    With", by dropping them on the icon, or with a double-click when it is
    chosen for all PDFs.
-   Search can also look into comments and their answers.
-   All comments can be saved as a text file, page by page, with Comment >
    Export comments.
-   Words can be chosen with the keyboard alone: Enter on the pages, then
    the arrow keys, with Shift for more words. Everything for chosen words
    works with them, such as highlighting and copying.
-   Jobs offers Open and Show in folder for recognised text and converted
    office files, also when the tab was closed.
-   The size of attached files is shown, and Help has the item Privacy.
-   Help (F1) explains in ten topics what to do, step by step, and can be
    searched. It opens with the topic of the current work.

### Changed

-   Pages are printed on the chosen paper. Before, Windows was asked for
    paper of the size of each page.
-   Saving a signed file asks whether to keep the signature or the changes.

### Fixed

-   Pages that are dragged quickly to another place land there. Before, a
    slow computer could leave them where they were.

## \[0.2.0\] --- 2026-12-25 (Preview)

Notes for users: `docs/releases/0.2.0.md`.

### Added

-   Review workspace: highlight, underline and strike through words,
    notes, text boxes, drawings, shapes, arrows and stamps, with colours
    and line widths. All can be moved, resized and removed, also with the
    keyboard.
-   Comments beside the pages with answers, resolving, filters and order.
    Comments of other programs are shown and can be answered.
-   Edit workspace: add text in three fonts, images (PNG, JPEG, WebP, GIF,
    BMP), rectangles, ellipses, lines, arrows, and overlays that only
    cover. Place and size can be typed, and objects can be brought forward
    or sent back. They become a part of the page when the file is saved.
    Text that a file already has cannot be changed.
-   Organize workspace: move, turn, delete, insert, replace and extract
    pages, with the mouse and the keyboard. Pages can be empty or come from
    another file. The document shows its new order at once; the file changes
    when it is saved. Comments, headings and search go with their pages.
-   Duplicate pages, and crop them with a frame on the page or with margins
    in millimetres. Cropping hides the edges and does not remove them.
-   Headers and footers with the page number, the date and the file name,
    page numbers in five forms, and watermarks of words or a picture that
    can be moved, resized and turned on the page. They can be changed and
    removed later. PhReader writes the numbers again when pages move.
-   Combine files into a new one, with a page range for each file, and split
    a file by ranges, number of pages, bookmarks or size. The files that the
    pages come from are never changed.
-   Protect workspace: save a copy with a password (AES-256), with another
    one or without one, and limit printing, copying, comments, forms and
    changes. The security properties show how a file is protected. A file
    with limits asks for the password of its author first.
-   Redaction in the Protect workspace: mark words, areas or everything
    that a search found, then make a new file in which the text, images and
    drawings under the marks are gone, and on request also comments,
    properties and hidden content. The new file is checked, and a report
    says where marked words still are.
-   Forms workspace: type into the fields of a form, tick boxes and choose
    from lists, with the mouse or with Tab. A list names all fields and
    says which required ones are empty. The filled form is saved as a copy
    or printed, and can be cleared. Only Western letters can be written.
    Scripts of a form never run, so sums are not worked out; XFA forms are
    not supported.
-   Checking digital signatures in the Protect workspace: whether the
    signed content is the same, who signed, whether the certificate was
    valid, whether a time service confirmed the time, and what was changed
    afterwards, each on its own. Earlier versions of the file can be looked
    at and compared with the last one. Everything happens on the computer;
    whether a certificate was revoked is not checked.
-   Visual signatures: type, draw or choose a picture and place it on a
    page. The app says that this is not a digital signature.
-   Undo and redo, Save and Save a copy. PhReader asks before it replaces
    an original, and before changes are lost when a tab or the window is
    closed. A signed file is only saved as a copy.
-   The name on comments can be set in Settings.
-   A helper program with qpdf (ADR 0008) that reads and writes the files
    apart from the app.
-   Tools page with every tool, beside Home in the tab row.
-   Stars: a file with a star comes first on Home and stays on the list.
-   Previous and next page in the toolbar.
-   Text recognition (OCR) in the new Process workspace: scanned pages
    become searchable in a new PDF, or their text is saved as a text file.
    English and Bengali, three qualities, all on this computer. The search
    offers it for pages without text.
-   Export pages as PNG or JPEG images with 150, 300 or 600 dots per inch,
    in colour or in shades of grey, with or without comments. Save the text
    of a document as a text file, and the images that are inside it.
-   Make a PDF from images, from a text file (Western letters), or from an
    office file. Office files need LibreOffice, a separate free program that
    PhReader finds but does not install.
-   Make a file smaller without changing its images and text. When that
    saves nothing, PhReader says so and makes no file.
-   The Jobs panel lists text recognition and exports, with their progress,
    Cancel or Stop, and for exported images Show in folder.
-   Document properties (Ctrl+D): description, file, security, fonts and
    what else is in a file. Title, author, subject and keywords can be
    changed and saved as a new file, and everything can be copied as text.

### Changed

-   The app is now called PhReader, in one word. Version 0.1.0 was
    published as "Ph Reader". On Windows the installer removes that version
    first; settings, recent files and the choice as the default app for PDF
    files belong to both. On a Mac the old app can be put in the Trash.
-   Printing includes marks and the order of pages that are not saved yet.
-   New top bar: logo, file name and app name in the title bar; Home, Tools
    and the open files in one row; one toolbar for each workspace.
-   The tools are in a list on the right of the document and the navigator
    and attachments on the left. Both sides can be hidden, with the strip at
    their edge or with F4 and Shift+F4. Jobs and Settings are in the tab row.

### Fixed

-   Windows: PDF files get their red icon also when the app was made the
    default by picking `ph-reader.exe` by hand. A double-click on a PDF
    still works then after the app was renamed.
-   The page, prints and exported images show the words and choices of form
    fields that a file holds without a picture of them, as the Forms
    workspace does.

## \[0.1.0\] --- 2026-12-23 (Preview)

Notes for users: `docs/releases/0.1.0.md`.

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
    and builds for Windows and macOS.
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

-   Opening and reading PDF files: the system's file dialog, dropped
    files, tabs, password dialog, three page layouts, zoom, fit, rotation,
    focus column, keyboard navigation.
-   Navigator with headings and small pages, go to page (Ctrl+G), links
    after a question, saving attachments, switching layers.
-   Search in one or all open documents (Ctrl+F, F3, Shift+F3).
-   Recent files on Home with previews. Remembering and previews can be
    switched off, and the history can be cleared.
-   Printing (Ctrl+P and a button in the toolbar): all pages, the current
    one or some pages, then the print window of the system.
-   An own icon for PDF files on Windows when Ph Reader is the default app,
    and an entry in the "Open with" list (`docs/design/LOGO.md`).
-   Open-source licences window with the full text of everything in the
    app, links in About, and Report a problem, which opens GitHub in the
    browser after a question.
-   Release workflow that makes a draft with checksums.
-   Compatibility suite with Bengali, scanned, old Japanese, form, XFA,
    damaged, very large and 1,500-page documents.

### Changed

-   All documents say what is built and what is still a plan
    (2026-12-23).
-   The title bar and menu bar have the dark colour of the workspace rail,
    and the command palette opens in the middle of the window.
-   The logo, an open book, as the icon of the app and of the Windows
    installer, in the title bar on Windows, and in About
    (`docs/design/LOGO.md`).
-   The logo in the title bar on Windows is larger and goes to Home, and
    the buttons of the reading toolbar have more room.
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
-   The search field stays in view while going through many matches, and
    macOS no longer lays spelling suggestions over the results.

### Security

-   PDF files are only read. The interface gets a number for each file,
    never its path. Scripts in a PDF do not run, links that would start a
    program do nothing, and web links open only after a question.

## \[1.0.0\] --- Not released

The first stable release will be recorded here only after the release
acceptance criteria are met.
