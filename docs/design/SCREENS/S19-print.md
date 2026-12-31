# S19 Print

Chosen by the owner: **1, classic dialog** ([alternatives](../../phase-0.5/mockups/batch-4/S19-print/README.md)). Approved 2026-12-22.

![Print](../../phase-0.5/final-design/S19-print/S19-light-standard.png)

## Layout

Preview on the left, printer, pages, copies, sides, paper, size and comments on the right.

## Behaviour

- Ctrl+P opens it. The button states the number of pages.
- Use the Windows print dialog is always available.
- No printer: a notice, a link to system settings and Check again.

## Notes from building (2026-12-23)

- Built early at the owner's request: only the choice of pages. Printer, copies, sides, paper and preview are in the print window of the system, which opens next. The rest comes in Phase 5.

## Notes from building (2026-12-25)

- The whole dialog is built. The field for pages is there only when Range is chosen, and the field for the percent when Custom % is.
- macOS: the dialog has everything but printer, copies and sides. The print window of macOS follows, as the drawing `S19-3-light-standard-state-macos-handoff` says, and begins with the chosen paper. The button ends with "…" there.
- With several pages on a sheet, Size is replaced by a line that says that they are always fitted, and the preview counts sheets.
- The states of a printer are Ready, Offline, Paused and Needs attention.
- While it prints, the dialog shows how many sides were sent, and Cancel stops it.

## Changed on 2026-12-31

Asked for by the owner.

- The box for the page range is always there; typing in it chooses it.
- One side or both sides is a choice of its own. With both sides a second one says on which edge the paper is flipped.
- The dialog starts with the choices of Settings, Print.

## Components

Dialog, list, stepper, radio, segmented choice, notice. Rules: [COMPONENTS.md](../COMPONENTS.md).

## Smallest window (960 × 600)

The preview is hidden and the options scroll. Not drawn.

## States and pictures

| Shows | Theme | Window | Files |
|---|---|---|---|
| Main view | Light | 1280 × 720 | [PNG](../../phase-0.5/final-design/S19-print/S19-light-compact.png) · [SVG](../../phase-0.5/final-design/S19-print/S19-light-compact.svg) |
| Main view | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S19-print/S19-light-standard.png) · [SVG](../../phase-0.5/final-design/S19-print/S19-light-standard.svg) |
| Main view | Dark | 1280 × 720 | [PNG](../../phase-0.5/final-design/S19-print/S19-dark-compact.png) · [SVG](../../phase-0.5/final-design/S19-print/S19-dark-compact.svg) |
| Main view | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S19-print/S19-dark-standard.png) · [SVG](../../phase-0.5/final-design/S19-print/S19-dark-standard.svg) |
| Bengali | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S19-print/S19-light-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S19-print/S19-light-standard-bengali.svg) |
| Bengali | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S19-print/S19-dark-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S19-print/S19-dark-standard-bengali.svg) |
| No printer | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S19-print/S19-light-standard-state-no-printer.png) · [SVG](../../phase-0.5/final-design/S19-print/S19-light-standard-state-no-printer.svg) |
