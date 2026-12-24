# 0012 — Forms are filled in with qpdf, and their scripts never run

- **Date:** 2026-12-24
- **Status:** Accepted
- **Builds on:** [0008](0008-marks-with-qpdf.md); changes decision D3 of [0000](0000-phase-0-decision-record.md), which gave the content of files to PDFium

## Context

A form keeps a value for each field and, for each place of the field on a page, a drawing of it. Both must be right: some programs show the drawing, others make their own from the value. The first plan was to use PDFium for this. Marks, pages and passwords are written by qpdf in a helper program today, and a second engine would write the same file twice.

## Decision

1. PDF.js reads the fields. The interface puts its own controls over the pages, so that they work with the keyboard and with screen readers.
2. The interface works out the size of the letters and the place of each line (`src/services/forms/fields.js`). The helper writes the value and draws exactly that (`src-tauri/src/helper/forms.rs`).
3. What is filled in is in the same list of changes as marks. Undo, saving, printing and new files from pages work with it like with everything else.
4. For boxes to tick, the drawings of the author are used.
5. Scripts in a form are never run. PhReader reads the usual script for dates only to say which form of date is expected. When there are other scripts, the list of fields says that sums and checks are not made.
6. Fields that are locked, hidden or already signed cannot be changed. When the author does not allow filling in, nothing can.

## Alternatives

- **PDFium:** draws fields itself, but needs a large library and a second way to save.
- **Leave the drawing to other programs** (`/NeedAppearances`): many viewers and printers then show an empty form.

## Consequences

- Only Western letters can be written, as for new text ([0007](0007-english-first-1-0.md)). Other letters are refused with a message, and choices with such letters cannot be made.
- The letters are those of the standard fonts, not always the font of the author.
- XFA forms are not supported, and the app says so.
- Fields on pages that came from another file can be filled in after the document is saved and opened again.
- FDF and XFDF come after 1.0.
