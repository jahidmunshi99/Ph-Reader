# Export and Conversion

Status: built, in testing. Design: `docs/design/SCREENS/S18-export.md`. Decision: ADR 0015.

## What it does

-   Exports pages as PNG or JPEG images, the text as a text file, and the
    images that are inside a document.
-   Makes a PDF from images, from a text file, or from an office file with
    a LibreOffice that the person installed.
-   Makes a smaller copy of a document without any loss.

Documents never change. Everything happens on this computer.

## Where it is

| Part | File |
|---|---|
| Dialogs, message at the top | `src/features/convert/` |
| Exports that take a while: order, stopping, result | `src/stores/export-store.js` |
| Drawing pages, finding images, plain text, new pages, names | `src/services/export/` |
| Native commands | `src-tauri/src/commands/conversion.rs` |
| Finding, starting and ending LibreOffice | `src-tauri/src/office.rs` |
| Writing new documents | `src-tauri/src/helper/creating.rs` |

## Limits

-   Changes that are not saved yet are in the export.
-   One export runs at a time. It stops when its document is closed;
    finished images stay.
-   Extracted images are PNG with the colours that PDF.js shows, also when
    the file holds a JPEG. Masks with one colour and drawings are left out.
-   Plain text follows the order in the file. Tables and columns can be
    mixed up, and scans have no text before it was recognized.
-   A PDF from a text file has the lines, columns and indents of the file, in
    typewriter letters of 10 points. There is no choice of font or size
    (decided by the owner). Lines with more than 80 letters are broken on A4.
-   Text files can have up to 2 MB and Western letters only. Images can
    have up to 100 MB each.
-   A smaller copy keeps its photos as they are, so scans hardly shrink.
    Digital signatures do not verify in it; the dialog says so.
-   Office files with a password cannot be converted.

## Tests

`src-tauri/tests/conversion.rs`, `src/services/export/exports.test.js` and
`tests/e2e/export.spec.js`.
