# 0015 — Pictures come from PDF.js, new files from qpdf, and office files from an installed LibreOffice

- **Date:** 2026-12-24
- **Status:** Accepted
- **Builds on:** decision D7 in [0000](0000-phase-0-decision-record.md) (LibreOffice is never bundled), [0008](0008-marks-with-qpdf.md) and [0009](0009-pages-with-qpdf.md)

## Context

The approved design (S18) exports pages as images and text, and makes PDFs from other files. No path may reach the interface, no file may be replaced unseen, and nothing may be uploaded.

## Decision

1. PDF.js draws the pages for images, as for printing, in the interface. The native side only writes the finished file. A page has at most 100 million pixels and 16,000 on its longer side; a larger one gets fewer dots per inch. The file says how many it has.
2. Comments are left out by telling PDF.js to skip them. Fields of forms always stay, because they are content for most people.
3. Images inside a document are saved as PNG in their own size, each one once. Masks with only one colour are parts of drawings and are left out.
4. Exported files go into one folder that the person sees and can change. Names that exist get a number.
5. New documents from images and text files are written by the helper program with the same code as new objects in Edit. Text files can therefore have Western letters only. The dialog says so and offers LibreOffice.
6. A smaller file means packing without loss: object streams, Deflate for what is not packed yet, and leaving out what nothing uses. Images are not made worse. When the result is not smaller, no file is made.
7. Office files are converted by a LibreOffice that the person installed. The app looks in the usual places or lets the person show it, and starts only a program with its name. Each file gets fresh settings that are thrown away: no macros, no updating of links, and a proxy that does not exist, so that it cannot load what the file links to. It works on a copy, can be stopped, and is ended after ten minutes.

## Alternatives

- **Drawing pages in the native side with PDFium:** a second engine whose pages can look different from those on the screen.
- **Bundling LibreOffice:** more than 300 MB, and other licences to fulfil.
- **Online services for conversion:** against the privacy model.
- **Making photos smaller:** a loss that needs choices and a preview. After 1.0.

## Consequences

- The helper protocol has version 9.
- How well an office file is converted depends on LibreOffice and the fonts of the computer. The dialog says so; nothing here measures it.
- The settings for LibreOffice are no sandbox. A mistake in LibreOffice itself could still do harm with a hostile file, as when the person opens it there.
- CI installs LibreOffice on Windows and Apple Silicon only for the tests. It is the newest version. Versions before 26.8.2 could load linked content without asking (CVE-2026-5202). The settings above keep LibreOffice from every server, which CI checks, but no such old version is tested, so a current LibreOffice is the better choice.
