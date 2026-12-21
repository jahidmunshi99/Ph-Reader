# Editor Module

## Purpose

Provide safe, clearly described PDF editing operations.

## Editing Categories

1.  Add new text or image objects.
2.  Modify existing PDF objects where the engine supports it.
3.  Apply annotations.
4.  Reconstruct content through OCR or conversion where explicitly
    chosen.

These categories must not be confused in the UI.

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
