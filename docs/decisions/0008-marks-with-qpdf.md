# 0008 — Comments, marks and new objects are written with qpdf in a helper program

- **Date:** 2026-12-23
- **Status:** Accepted on 2026-12-24, when the owner had the Review and Edit workspaces merged
- **Changes:** the row "PDFium: annotations" of [0006](0006-phase-1a-results-and-platforms.md) and of `PDF_ENGINE.md`

## Context

Phase 0 gave annotations to PDFium. When the Review workspace was built, two parts of the approved design (S07) could not be made with it: PDFium's public functions cannot connect an answer to a comment (`IRT`), and cannot make lines and arrows. Changing a comment must also leave everything else in the file as it is.

## Decision

| Topic | Decision |
|---|---|
| Engine for marks and comments | qpdf 12, built into our own helper program `ph-reader-helper` |
| Rust package | `qpdf` 0.3.9 with its own copy of the C++ code, no GnuTLS |
| Look of a mark | Ph Reader writes an appearance for each mark, so that other programs show the same |
| Process | One helper process for each task, JSON on its standard input and output, at most 180 seconds |
| New text, images and shapes in the page itself (Edit workspace) | Also qpdf, for now |
| PDFium | Not in the app for now; it can be added later |

## Why

- qpdf works with the objects of the file, so every part of an annotation can be written, and what Ph Reader does not know stays as it is.
- It is already an approved engine, needed later for page operations and passwords.
- A damaged file can stop only the helper, not the app.

- New objects are new content, which qpdf can add. One engine keeps the installer smaller and needs no extra signing step on macOS.

## Can be revisited

The project coordinator, not the owner, chose qpdf alone for the Edit workspace on 2026-12-23, because PDFium can still be added. The owner was told and can change it. PDFium is needed as soon as objects that are already in a PDF, such as its images, are to be moved or removed; until then the app cannot do that.

## Consequences

- The program for the look of marks is our own (`src-tauri/src/helper/appearance.rs`).
- Words on the page (text box, stamp) use the Helvetica that every PDF program has, so only Western letters can be written. Comments and answers can be in any script.
- The helper is a second program in the installer. CI runs it in the finished build.
- The first build on a computer also builds qpdf, about one minute.
