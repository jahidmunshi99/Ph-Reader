# Editor Module

## Purpose

Provide safe, clearly described PDF editing operations.

## Editing Categories

1.  Add new text or image objects (Bengali text
    after 1.0, shaped with HarfRust).
2.  Modify existing PDF objects where the engine supports it: moving,
    resizing and deleting added objects, and changing words of a page
    (ADR 0020).
3.  Apply annotations.
4.  Reconstruct content through OCR or conversion where explicitly
    chosen.

These categories must not be confused in the UI.

## State (2026-12-31)

Built: marks and comments in the Review workspace (category 3), and the
Edit workspace (categories 1 and 2).

## Engines

qpdf writes marks, comments, new text, images and shapes (ADR 0008), and
replaces words of a page (ADR 0020). It works in a helper process on a working copy, through
the operation model in `ARCHITECTURE.md` §4. PDF.js only displays the
result.

## Marks and comments

-   Marks made by PhReader can be changed completely. Those of other
    programs can be answered, resolved and removed; what PhReader cannot
    show is kept in the file and listed as read-only.
-   Undo works until the document is closed, also past a save.
-   Quick changes of one mark, as with the arrow keys, are one step.

Known limits:

-   Text boxes and stamps can only be written in Western letters. Comments
    can be in any script.
-   Small pages in the Navigator show the marks as in the opened file.
-   On a Mac, quitting from the Dock or logging off does not ask about
    changes.

## Words of a page

-   PDF.js gives the pieces of text; `src/services/marks/old-words.js` joins
    them to lines, and `src/features/edit/PageWords.jsx` puts a button over
    each. A click asks the helper (`find_words`) if the letters can be taken
    out, and then opens a text box that has `replaces`.
-   On saving, `src-tauri/src/helper/redaction/replacing.rs` takes the
    letters of that area out of the page, with the same walk through the
    page as redaction, and the new words are drawn with the font of the file
    when it has all of their letters.
-   It is not a redaction: other copies of the words, as in the title of the
    file, bookmarks or comments, stay. Protect removes words for good.

Known limits:

-   Line by line; the text after it does not move along.
-   Western letters and what the font of the file has without joining.
    Bengali, Arabic and other joined scripts cannot be written.
-   Not for scans, sideways text, and fonts with a character map that the
    helper does not know.
-   New words can be searched after the file is saved and opened again.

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
