# 0010 — Redaction rewrites pages with qpdf, or makes them pictures

- **Date:** 2026-12-24
- **Status:** Proposed; it is accepted when the owner has redaction merged
- **Changes:** `docs/modules/security/redaction.md` and `PDF_ENGINE.md`, which named PDFium for removing objects

## Context

Redaction must take the content out of a file, not cover it. The plan was PDFium's removal of objects. PDFium removes whole text objects, which are often whole lines, and would be a second engine beside qpdf ([0008](0008-marks-with-qpdf.md)).

## Decision

1. The helper program reads the content of a marked page step by step, as a viewer does, and writes it again without what lies under the marks: single letters, pixels of pictures, and parts of lines and shapes. What is left stays where it was.
2. When it meets something that it cannot measure or decode, it does not guess. It names the page, and nothing is written. The person can then let that page become a picture, or stop.
3. A picture of a page is drawn by PDF.js and cleaned by the helper program too. The person can choose this for all marked pages.
4. What repeats a page goes too: form fields, links, stamps, thumbnails and the texts for screen readers on marked pages. The whole file is written again without earlier versions.
5. The helper reads the finished file again and looks under every mark. If anything is left, there is no new file.
6. The app then opens the new file, looks for the marked words elsewhere in its text, comments, bookmarks and properties, and says where they still are.
7. The result is always a new file.

## Alternatives

- PDFium: removes too much at once, and does not clean pixels or repeated texts.
- Only pictures: the safest, but the whole page could no longer be searched, copied or read aloud.

## Consequences

- These make a page a picture: JPEG 2000, JBIG2 and fax pictures under a mark, vertical writing, fonts with predefined East Asian encodings, some patterns, and broken content.
- The width of a black box still tells how long the removed words were.
- A font inside the file can still tell which letters the whole document used, but not where.
- Attached files are not looked into. The report says when there are any.
- One new library: `jpeg-encoder`, which writes cleaned photos.
