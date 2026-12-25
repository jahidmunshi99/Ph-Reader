# Reader Module

## Purpose

Provide reliable PDF viewing and navigation.

## Capabilities

All are built except reading progress.

-   Open local PDF files.
-   Render pages progressively.
-   Multi-tab reading.
-   Page navigation and zoom.
-   Continuous, single-page, and facing-page modes.
-   Thumbnails and outline.
-   Text search.
-   Links and attachment listing.
-   Reading progress.
-   Print integration.

## Requirements

-   Use PDF.js through a dedicated adapter, for display, text layer,
    search, and links only (no saving through PDF.js).
-   PDF.js 6.x requires WebKit/Safari 18+ on macOS; WebView2 on
    Windows 11.
-   Do not block the UI during rendering.
-   Cancel obsolete rendering tasks.
-   Release resources when tabs close.
-   Handle encrypted and malformed documents with clear errors.
-   Do not execute embedded JavaScript.

## How It Works

| Part | Where |
|---|---|
| Files: open, read a part, close | `src-tauri/src/documents.rs` |
| PDF.js and everything that knows it | `src/services/pdf/` |
| Open documents and tabs | `src/stores/documents-store.js`, `tabs.js` |
| Search over documents | `src/stores/search-store.js` |
| Toolbar, pages, navigator, panels | `src/features/reader/` |
| Recent files | `src/features/home/`, `src-tauri/src/database/recent.rs` |

The native side opens a file once and gives the interface a number.
PDF.js asks for the parts it needs, so a large file is not read as a
whole. Only pages near the visible ones are drawn.

Search is our own, on the text that PDF.js gives. It finds text over line
breaks and marks it on the page.

## Printing

The owner asked for printing on 2026-12-23, before its own phase. Ph
Reader asks only for the pages. It draws them at 200 dots per inch
(`src/services/pdf/print.js`) and opens the print window of the system for
printer, copies and paper. The rest of the approved dialog (S19) follows
in Phase 5.

-   Windows: each page gets paper of its own size and direction.
-   macOS: every page is fitted to the chosen paper, upright, a little
    smaller than A4. Wide pages are turned.
    Tried on a Mac by saving 12 pages as a PDF file, not on paper.
-   A file whose author has switched printing off is not printed.
-   Text is printed as a picture.

## Limits

-   Some PDF makers store Bengali letters without their full text. Such
    words look right, but search and copy get them wrong (ADR 0007).
-   XFA forms show only their plain pages, with a notice.
-   Scanned pages have no text until it was recognized (Recognise text); the
    search says how many pages have none.
-   Reading progress and the size of the window are not kept between two
    starts of the app.

## Tests

The compatibility suite of Phase 2 is `tests/e2e/corpus.spec.js`; its
files are described in `tests/fixtures/README.md`.

| Kind | Expected |
|---|---|
| Bengali and English, embedded fonts, compressed objects | Drawn, and found by search |
| Scans: grey JPEG, CMYK JPEG, JPEG 2000 | Drawn; search says the pages have no text |
| Old Japanese encoding, font not embedded | Text is right |
| Filled form, highlight, scripts, link to a program | Values are shown; nothing runs |
| XFA form | Notice |
| Wrong table of objects | Repaired while reading |
| File cut in half | Message that it is damaged |
| One broken page | The other pages still work |
| Pages of 14,400 and 90 points | Drawn at every zoom |
| 1,500 pages | Quick; fewer than 15 pages are held |

Passwords, links, attachments, layers, layouts and rotation are in the
other files of `tests/e2e/`.
