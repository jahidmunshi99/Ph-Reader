# Editor Module

## Purpose

Provide safe, clearly described PDF editing operations.

## Editing Categories

1.  Add new text or image objects (Bengali text
    after 1.0, shaped with HarfRust).
2.  Modify existing PDF objects where the engine supports it (moving,
    resizing, deleting added objects in 1.0; editing existing text
    objects is post-1.0, decision D8).
3.  Apply annotations.
4.  Reconstruct content through OCR or conversion where explicitly
    chosen.

These categories must not be confused in the UI.

## State (2026-12-23)

Built: marks and comments in the Review workspace (category 3). The Edit
workspace (categories 1 and 2) comes next.

## Engines

qpdf writes marks and comments (ADR 0008); PDFium will write new text,
images and shapes. Both work in a helper process on a working copy, through
the operation model in `ARCHITECTURE.md` §4. PDF.js only displays the
result.

## Marks and comments

-   Marks made by Ph Reader can be changed completely. Those of other
    programs can be answered, resolved and removed; what Ph Reader cannot
    show is kept in the file and listed as read-only.
-   Undo works until the document is closed, also past a save.
-   Quick changes of one mark, as with the arrow keys, are one step.

Known limits:

-   Text boxes and stamps can only be written in Western letters. Comments
    can be in any script.
-   Words can only be chosen with the mouse, so highlighting needs one.
    Notes, shapes, text boxes and stamps can be placed with Enter.
-   Small pages in the Navigator show the marks as in the opened file.
-   On a Mac, quitting from the Dock or logging off does not ask about
    changes.

## Requirements

-   Work on a copy by default.
-   Support undo/redo for operations in the current session.
-   Preserve source files.
-   Explain unsupported font and layout cases.
-   Warn when signatures or advanced structures may be invalidated.
-   Validate saved output by reopening it.

## Tests

Test text positioning, fonts, image placement, object selection,
save/reopen, and preservation of unrelated content.
