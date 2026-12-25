# Text Recognition (OCR)

Status: built and merged; the hand tests in `TESTING.md` are not done yet. Design: `docs/design/SCREENS/S12-ocr.md`. Decision: ADR 0014.

## What it does

-   Recognizes English and Bengali, also mixed, on scanned pages, on the
    current page or on chosen pages.
-   Makes a new PDF whose scans can be searched and copied from, or a text
    file. The document itself never changes, and nothing is uploaded.
-   Shows how far each page is and how sure its text is.

## Where it is

| Part | File |
|---|---|
| Dialog, message over the pages, list of pages | `src/features/recognise/` |
| Jobs: order, cancelling, saving | `src/stores/recognise-store.js` |
| Finding scans, pictures of pages, places on the page | `src/services/pdf/recognition.js` |
| Comparing results, plain text | `src/services/pdf/recognized-lines.js` |
| Native commands | `src-tauri/src/commands/recognition.rs` |
| Cleaning the picture, starting Tesseract, reading its table | `src-tauri/src/recognition/` |
| Writing the unseen text | `src-tauri/src/helper/recognized.rs` |
| Building Tesseract, fetching the language data | `scripts/get-tesseract.js` |

## How a page is read

1.  PDF.js draws it in shades of grey, turned as it is shown, without
    comments.
2.  The app softens the grain and makes uneven paper white.
3.  Tesseract finds the words. **Best** does this twice and keeps the
    surer result.
4.  The words are put on straight lines, which may be a little skew.
5.  Places are changed to the units of the page. For a PDF, words are left
    out where the page has text already.
6.  The helper program writes the words over the scan without drawing them,
    checks the new file and only then puts it in its place.

A page counts as a scan when it has no text, or fewer than 200 characters
and a picture.

## Limits

-   Pages must stand upright. Turn them in Organize first.
-   Small or poor print, handwriting, tables and columns give errors. The
    confidence is the estimate of the program and no promise.
-   Digital signatures do not verify in the new file; the dialog says so.
-   Recognized words cannot be corrected in the app.
-   Only one job runs at a time. "Show in folder" of the design is not built.
-   Other languages come after 1.0.

## Tests

`src-tauri/tests/recognition.rs` reads real scans with the real program,
`src/services/pdf/recognized-lines.test.js` covers the results, and
`tests/e2e/recognise.spec.js` the interface.
