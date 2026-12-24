# S10 Combine and split

Chosen by the owner: **1, dialogs** ([alternatives](../../phase-0.5/mockups/batch-2/S10-combine-split/README.md)). Approved 2026-12-22.

![Combine and split](../../phase-0.5/final-design/S10-combine-split/S10-light-standard.png)

## Layout

Combine: a list of files with page ranges. Split: by ranges, every N pages, bookmarks or size, with a preview of the result.

## Behaviour

- Order changes with the move buttons, Alt with arrows, or dragging.
- The main button states the result, such as Combine (84 pages).
- Protected input files produce an unprotected result, and the dialog says so. Originals never change.

## As built (2026-12-24)

- Combine also takes documents that are open, with their changes that are not saved yet.
- Combine saves one new file, which opens in a tab. Bookmarks can come along, and each file can get a bookmark with its name.
- Split writes the parts into the folder of the document or another one. A name that is taken gets a number; no file is replaced.
- Combined and split files have no password and no digital signatures. Attachments and the tags for screen readers of the files do not come along.

## Components

Dialog, list row, text field, segmented tabs, notice. Rules: [COMPONENTS.md](../COMPONENTS.md).

## Smallest window (960 × 600)

The file list scrolls inside the dialog. Not drawn.

## States and pictures

| Shows | Theme | Window | Files |
|---|---|---|---|
| Main view | Light | 1280 × 720 | [PNG](../../phase-0.5/final-design/S10-combine-split/S10-light-compact.png) · [SVG](../../phase-0.5/final-design/S10-combine-split/S10-light-compact.svg) |
| Main view | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S10-combine-split/S10-light-standard.png) · [SVG](../../phase-0.5/final-design/S10-combine-split/S10-light-standard.svg) |
| Main view | Dark | 1280 × 720 | [PNG](../../phase-0.5/final-design/S10-combine-split/S10-dark-compact.png) · [SVG](../../phase-0.5/final-design/S10-combine-split/S10-dark-compact.svg) |
| Main view | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S10-combine-split/S10-dark-standard.png) · [SVG](../../phase-0.5/final-design/S10-combine-split/S10-dark-standard.svg) |
| Bengali | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S10-combine-split/S10-light-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S10-combine-split/S10-light-standard-bengali.svg) |
| Bengali | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S10-combine-split/S10-dark-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S10-combine-split/S10-dark-standard-bengali.svg) |
| Split | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S10-combine-split/S10-light-standard-split.png) · [SVG](../../phase-0.5/final-design/S10-combine-split/S10-light-standard-split.svg) |
| Split | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S10-combine-split/S10-dark-standard-split.png) · [SVG](../../phase-0.5/final-design/S10-combine-split/S10-dark-standard-split.svg) |
| Split, Bengali | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S10-combine-split/S10-light-standard-split-bengali.png) · [SVG](../../phase-0.5/final-design/S10-combine-split/S10-light-standard-split-bengali.svg) |
