# 0020 — Words of a page are taken out and written anew, line by line

- **Date:** 2026-12-31
- **Status:** Accepted
- **Builds on:** [0008](0008-marks-with-qpdf.md) (new objects), [0010](0010-redaction-with-qpdf.md) (taking letters out)
- **Changes:** decision D8 of [0000](0000-phase-0-decision-record.md), which left the editing of existing text for after 1.0

## Context

The owner asked that Edit changes what a PDF already says. A PDF has no paragraphs: a page is a list of letters with places, often in a font that holds only the letters that were used.

## Decision

1. PDF.js finds the pieces of text of a page, and the interface joins them to lines. One line is changed at a time.
2. A changed line is a text box that also names the area whose letters it replaces. Undo, saving, unsaved work and printing treat it as any other object.
3. On saving, the helper goes through the page as for a redaction, takes out only the letters in that area, and draws the new words. Lines, pictures and colours below stay.
4. The new words use the font of the file when it has every letter that is needed. Otherwise the whole line uses the most similar of the three fonts that every PDF program has, and the app says so.
5. Before a line opens, the helper says if its letters can be taken out. Scans, unknown fonts and scripts that must be joined are refused with a reason, never half done.

## Alternatives

- **PDFium:** can change text objects, but writes the whole page anew, needs another program in the app, and has the same trouble with missing letters.
- **Covering the old words:** they would still be in the file, and found by a search.
- **Paragraphs that flow again:** needs guesses about the layout that are wrong too often for a file that others rely on.

## Consequences

- No new package. Redaction and this feature share one walk through the page, so a fault there concerns both.
- It is not a redaction: copies of the words elsewhere in the file stay.
- Longer words can run into what follows them; the person sees this at once and can move or shrink the line.
