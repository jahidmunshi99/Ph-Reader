# S18 Export and convert

Chosen by the owner: **1, dialogs** ([alternatives](../../phase-0.5/mockups/batch-4/S18-export-conversion/README.md)). Approved 2026-12-22.

![Export and convert](../../phase-0.5/final-design/S18-export/S18-light-standard.png)

## Layout

Dialogs for images, text and office files, with a preview and the names of the files to be made.

## Behaviour

- The main button states the number of files.
- Office files need LibreOffice, a separate free program. If it is missing the dialog says so and offers the download page.
- Long exports continue in the background.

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
