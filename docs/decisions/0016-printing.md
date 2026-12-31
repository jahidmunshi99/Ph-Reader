# 0016 — Pages are printed as pictures: by PhReader on Windows, by the print window on macOS

- **Date:** 2026-12-25
- **Status:** Accepted (owner merged it, 2026-12-25)
- **Builds on:** [0015](0015-export-and-conversion.md) (PDF.js draws pages)

## Context

The approved design (S19) has printer, copies, sides and paper in our own dialog, and on macOS the print window of the system as the last step. The web view alone can only open a print window. Neither Tauri nor the web view lists printers.

## Decision

1. PDF.js draws each side of paper in the interface, for the preview and for the printer alike.
2. On Windows the native side lists printers and prints through GDI and the spooler, which every driver supports. It gets finished pictures and never the document. The picture covers the whole paper, so the driver moves and scales nothing.
3. These functions exist only in C. One file, `src-tauri/src/printing/windows.rs`, may therefore use `unsafe`, which is refused everywhere else. Each block says why it is sound.
4. On macOS the web view prints as before. PhReader only chooses the paper in the print settings that the window begins with. This needs no `unsafe`.
5. The two packages for this, `windows-sys` and `objc2-app-kit` with `objc2-foundation`, are parts of Tauri already. Nothing new is shipped.

## Alternatives

- **PDFium printing into GDI or XPS:** sharper text, but a second engine whose pages can look different, and not in the app yet (ADR 0008).
- **The print function of WebView2 with a chosen printer:** no list of printers or paper, and no way to test it without a window.
- **`lp` or PDFKit on macOS:** would replace the print window that the design keeps.

## Consequences

- Text on paper is a picture of 300 dots per inch, and print jobs are larger than with text.
- CI prints on "Microsoft Print to PDF" and checks the pages of the file. Paper, both sides and margins of real printers need a hand test.
