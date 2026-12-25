# S18 Export and convert

Chosen by the owner: **1, dialogs** ([alternatives](../../phase-0.5/mockups/batch-4/S18-export-conversion/README.md)). Approved 2026-12-22.

![Export and convert](../../phase-0.5/final-design/S18-export/S18-light-standard.png)

## Layout

Dialogs for images, text and office files, with a preview and the names of the files to be made.

## Behaviour

- The main button states the number of files.
- Office files need LibreOffice, a separate free program. If it is missing the dialog says so and offers the download page.
- Long exports continue in the background.

## Built differently

- Colour is full colour or shades of grey.
- The PNG and JPEG images are saved beside each other under new names; no file is ever replaced.
- Extracting the images inside a PDF, making a PDF from images or from a text file, and making a file smaller have dialogs of the same kind. They were not drawn. After seeing them the owner decided (2026-12-25) that a PDF from a text file has no choice of font or size: the text goes in as it is. Exported text gets no page marks unless the person ticks them.
- An office file has a dialog of its own, with Get LibreOffice, Check again and Show where it is.
- When an export ends in the background, a message at the top says so.
- In the Process workspace, Convert and Export are menus. Without a document it offers to make a new PDF.

## Components

Dialog, radio, segmented choice, text field, notice, progress. Rules: [COMPONENTS.md](../COMPONENTS.md).

## Smallest window (960 × 600)

The preview is hidden first. Not drawn.

## States and pictures

| Shows | Theme | Window | Files |
|---|---|---|---|
| Main view | Light | 1280 × 720 | [PNG](../../phase-0.5/final-design/S18-export/S18-light-compact.png) · [SVG](../../phase-0.5/final-design/S18-export/S18-light-compact.svg) |
| Main view | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S18-export/S18-light-standard.png) · [SVG](../../phase-0.5/final-design/S18-export/S18-light-standard.svg) |
| Main view | Dark | 1280 × 720 | [PNG](../../phase-0.5/final-design/S18-export/S18-dark-compact.png) · [SVG](../../phase-0.5/final-design/S18-export/S18-dark-compact.svg) |
| Main view | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S18-export/S18-dark-standard.png) · [SVG](../../phase-0.5/final-design/S18-export/S18-dark-standard.svg) |
| Bengali | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S18-export/S18-light-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S18-export/S18-light-standard-bengali.svg) |
| Bengali | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S18-export/S18-dark-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S18-export/S18-dark-standard-bengali.svg) |
| LibreOffice not found | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S18-export/S18-light-standard-state-libreoffice-missing.png) · [SVG](../../phase-0.5/final-design/S18-export/S18-light-standard-state-libreoffice-missing.svg) |
| In progress | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S18-export/S18-light-standard-state-progress.png) · [SVG](../../phase-0.5/final-design/S18-export/S18-light-standard-state-progress.svg) |
