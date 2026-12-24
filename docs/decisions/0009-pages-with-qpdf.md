# 0009 — Pages are organized, combined and split with qpdf

- **Date:** 2026-12-24
- **Status:** Accepted on 2026-12-24, when the owner had the Organize workspace merged
- **Changes:** the row "Add page" of `PDF_ENGINE.md`, which named PDFium and qpdf

## Context

The Organize workspace moves, turns, deletes, inserts and replaces pages, and makes new files from pages. All of that is about the structure of a file. The helper program with qpdf ([0008](0008-marks-with-qpdf.md)) is in the app already, and nothing here needs a page to be drawn.

## Decision

1. The helper program does all work on pages with qpdf. PDFium is still not part of the app.
2. A page has a number that lasts: the pages of the opened file have 1 to N, and added pages get the numbers after that. Marks and objects keep the number of their page wherever it goes.
3. One operation of the edit log holds the whole order with the turns of each page. Undo takes it back like every other step.
4. The interface shows the new order at once, with PDF.js, from the files that are open. Nothing is written until the person saves.
5. Extracting, splitting and combining always make new files. The files that the pages come from are never changed.

## Consequences

- When pages come from another file, their content, comments and form fields come along. The tags for screen readers, attachments and scripts of that file do not.
- New files have no password and no digital signatures. For a protected file the app says so before.
- Comments on inserted pages are in the comment list only after the file is saved and opened again.
- Bookmarks that lead to a deleted page lead nowhere or are removed.
