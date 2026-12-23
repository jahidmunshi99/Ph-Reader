# 0008 — Comments and marks are written with qpdf in a helper program

- **Date:** 2026-12-23
- **Status:** Proposed; accepted when the owner merges the Review workspace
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
| PDFium | Stays the engine for new text, images and shapes in the page itself |

## Why

- qpdf works with the objects of the file, so every part of an annotation can be written, and what Ph Reader does not know stays as it is.
- It is already an approved engine, needed later for page operations and passwords.
- A damaged file can stop only the helper, not the app.

## Consequences

- The program for the look of marks is our own (`src-tauri/src/helper/appearance.rs`).
- Words on the page (text box, stamp) use the Helvetica that every PDF program has, so only Western letters can be written. Comments and answers can be in any script.
- The helper is a second program in the installer. CI runs it in the finished build.
- The first build on a computer also builds qpdf, about one minute.
