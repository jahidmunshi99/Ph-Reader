# Printing

Status: built and merged; not tried on paper. Design: `docs/design/SCREENS/S19-print.md`.
Decision: ADR 0016.

## What it does

-   Shows every side of paper as it will be printed, with the edges that
    the printer cannot reach.
-   Prints all pages, the current one or some, with changes that are not
    saved yet.
-   Paper, orientation, size (fitted, real, percent), 1 to 16 pages on a
    sheet, with or without comments, black and white.
-   Windows: printer with its state, copies, both sides. The print dialog
    of Windows can be used instead.
-   macOS: the print window of the system follows, with printer, copies and
    sides. It begins with the paper that was chosen.

-   Starts with the choices of Settings, Print (setting `print`). A printer or
    paper that is not there gives way to the usual one.

## Where it is

| Part | File |
|---|---|
| The dialog | `src/features/print/` |
| Where pages lie on paper | `src/services/print/layout.js` |
| Drawing a side of paper | `src/services/print/sheet-picture.js`, with `drawPage` of `src/services/export/page-pictures.js` |
| Sending it to a printer of Windows | `src/services/print/send.js` |
| The print window of the system | `src/services/print/system-window.js`, `src/styles/print.css` |
| Native commands | `src-tauri/src/commands/printing.rs` |
| Printers and jobs | `src-tauri/src/printing/` |

## Rules

-   Preview and paper are drawn by the same code.
-   On Windows one side after the other is drawn at 300 dots per inch and
    sent, so a long document is never in memory as a whole. For the print
    window all sides are drawn first, at 200.
-   A file whose author has switched printing off is not printed. When the
    author allows only a coarse print, it gets 150 dots per inch.
-   Copies are made by the printer when its driver can sort them. Otherwise
    the pages are sent once for each copy, with an empty back when a copy
    would begin on the back of the last one.
-   Turned paper can lie to the left or to the right in the printer, so the
    larger margin counts on both sides.

## Limits

-   Text is printed as a picture.
-   macOS: all sheets lie as the first one, and others are turned to fit.
    When another paper is chosen in the print window, a sheet can go over
    to a second one.
-   A job that the printer has begun can still come out after Cancel.
-   Not tried on paper; see the hand test in `TESTING.md`.
