# Editor Module

## Purpose

Provide safe, clearly described PDF editing operations.

## Editing Categories

1.  Add new text or image objects (Bengali text shaped with
    rustybuzz).
2.  Modify existing PDF objects where the engine supports it (moving,
    resizing, deleting added objects in 1.0; editing existing text
    objects is post-1.0, decision D8).
3.  Apply annotations.
4.  Reconstruct content through OCR or conversion where explicitly
    chosen.

These categories must not be confused in the UI.

## Engines

PDFium (helper process) applies edits to a working copy through the
operation model in `ARCHITECTURE.md` §2b. PDF.js only displays the
result. pdf-lib is not used.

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
