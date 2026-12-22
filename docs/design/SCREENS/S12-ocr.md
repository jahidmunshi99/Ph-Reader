# S12 Text recognition (OCR)

Chosen by the owner: **1, dialog** ([alternatives](../../phase-0.5/mockups/batch-3/S12-ocr/README.md)). Approved 2026-12-22.

![Text recognition (OCR)](../../phase-0.5/final-design/S12-ocr/S12-light-standard.png)

## Layout

One dialog: languages, pages, result, quality. Progress goes to a notification and a page list on the right.

## Behaviour

- Quality: Fast, Balanced, Best.
- Runs on the computer; nothing is uploaded and the scan is kept.
- Each page shows its state and confidence. Cancel keeps nothing half done.
- Extra languages download only when asked (working assumption).

## Changed since the batch review

- The page list moved to the right panel.

## Components

Dialog, checkbox, radio, segmented choice, notification, right panel. Rules: [COMPONENTS.md](../COMPONENTS.md).

## Smallest window (960 × 600)

The dialog scrolls; Start stays visible. Not drawn.

## States and pictures

| Shows | Theme | Window | Files |
|---|---|---|---|
| Main view | Light | 1280 × 720 | [PNG](../../phase-0.5/final-design/S12-ocr/S12-light-compact.png) · [SVG](../../phase-0.5/final-design/S12-ocr/S12-light-compact.svg) |
| Main view | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S12-ocr/S12-light-standard.png) · [SVG](../../phase-0.5/final-design/S12-ocr/S12-light-standard.svg) |
| Main view | Dark | 1280 × 720 | [PNG](../../phase-0.5/final-design/S12-ocr/S12-dark-compact.png) · [SVG](../../phase-0.5/final-design/S12-ocr/S12-dark-compact.svg) |
| Main view | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S12-ocr/S12-dark-standard.png) · [SVG](../../phase-0.5/final-design/S12-ocr/S12-dark-standard.svg) |
| Bengali | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S12-ocr/S12-light-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S12-ocr/S12-light-standard-bengali.svg) |
| Bengali | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S12-ocr/S12-dark-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S12-ocr/S12-dark-standard-bengali.svg) |
| In progress | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S12-ocr/S12-light-standard-state-progress.png) · [SVG](../../phase-0.5/final-design/S12-ocr/S12-light-standard-state-progress.svg) |
