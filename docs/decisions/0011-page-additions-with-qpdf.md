# 0011 — Headers, page numbers and watermarks are marked content that PhReader can change

- **Date:** 2026-12-24
- **Status:** Accepted
- **Builds on:** [0009](0009-pages-with-qpdf.md)

## Context

A header, page numbers or a watermark is on many pages and depends on them: on their number, size and turns. The owner wants to change or remove it later, also after the file was closed. PDF has no object for that. What other programs add cannot be told apart from the page.

## Decision

1. The interface works out every line and picture for each page (`src/services/stamps/layout.js`). The preview and the file use this one result, so they cannot differ. The helper only draws it.
2. Each of the three kinds is there once in a file. Its drawings are content streams of their own after the content of the page, which is not changed. A watermark behind the text is mixed with the page (blend mode Multiply), so that dark words stay as they are. Until 2026-12-25 it was before the content, where the picture of a scan hid it. The page can say `/Artifact` for them, so that screen readers leave them out.
3. The settings are in the file as private data of PhReader (`/PieceInfo`). The interface checks them like any other input.
4. Each kind has a layer (optional content). PhReader hides the old drawing with it while the new one is shown before saving. Other programs can show the layer in their list.
5. When pages of a file are added, moved or cropped, its headers and page numbers are written again. A watermark is not.
6. Cropping sets the box that is shown (`/CropBox`). It takes nothing out of the file, and the tool says so.
7. A copy of a page has its own comments and form fields, with new names.

## Consequences

- Only what PhReader added can be changed or removed.
- When pages go into another file, and when content is redacted, headers, numbers and watermarks become ordinary content and can no longer be changed.
- Another program that moves pages does not write the numbers again.
- The letters are those of the standard fonts: Western only, as for new text ([0008](0008-marks-with-qpdf.md)).
- A watermark behind the text also shows on scans and coloured pages, as it does before saving. On a black background it cannot be seen. A file saved by an older PhReader gets it when the watermark is changed.
- The date is the day on which the header was made or last changed in the tool.
