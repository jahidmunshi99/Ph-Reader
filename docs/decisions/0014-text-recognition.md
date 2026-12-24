# 0014 — Text is recognized by Tesseract, built from its source, with language data that was measured

- **Date:** 2026-12-24
- **Status:** Proposed
- **Builds on:** decision D6 in [0000](0000-phase-0-decision-record.md) (Tesseract as a command-line program), [0007](0007-english-first-1-0.md) and [0008](0008-marks-with-qpdf.md)

## Context

Scans have no text that can be searched or copied. The approved design (S12) makes a new, searchable PDF or a text file, on this computer, in English and Bengali, with three qualities. The Tesseract project publishes no programs for Windows or macOS itself.

## Decision

1. `scripts/get-tesseract.js` builds Tesseract 5.5.6 and Leptonica 1.87.0 from their published source code. Checksums are written in the script. Both are one program without other libraries, without network code and without readers for picture files. Nothing of it is kept in the repository.
2. The app starts the program once for each page. It gets the picture of the page on its standard input and answers with a table of words. Nothing is written to the disk. A page may take three minutes.
3. PDF.js draws the page in shades of grey, as it is shown. The app then softens the grain and makes uneven paper white. Without that step, grainy or shaded test scans gave no usable text at 300 dots per inch; with it, print of 11 and 12 points had at most 0.5 % wrong letters.
4. The qualities differ in what is read: **Fast** uses the small data at 200 dots per inch, **Balanced** the small data at 300, and **Best** the most exact data at 300 and at 400, of which the result with more sure letters is kept.
5. For Bengali only the most exact data is used. The small one lost a whole line of a clean test page without any sign of it.
6. The words go into the PDF as text that is not drawn, over the scan, with a font without shapes (the one that Tesseract uses for the same). The scan is not touched. The helper program writes it like all other changes, into a new file. Where a page has text already, recognized words are left out.
7. Up to three pages are read beside each other. Everything that was read stays in memory until it is saved; cancelling or closing the document throws it away.

## Alternatives

- **Programs built by others:** no official ones for both systems, and more libraries with more licences to check.
- **Tesseract as a library inside the app:** a crash or a page that never ends would take the app with it.
- **The text recognition of Windows and macOS:** two different results, and Bengali is not on every computer.
- **Letting Tesseract write the PDF:** it would write the picture again and lose everything else in the file.

## Consequences

- The installer grows by about 25 MB, nearly all of it language data.
- CMake is needed to build the app. CI keeps the built program between runs.
- The page must stand upright. Print under about 8 points, handwriting, tables and pages in columns give more errors. The app shows how sure each page is, which is the program's own estimate and no promise.
- More languages come after 1.0. Correcting recognized words by hand is not part of the approved design.
- Tesseract and its data are under Apache-2.0, Leptonica under BSD-2-Clause.
