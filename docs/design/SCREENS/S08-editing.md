# S08 Editing

Chosen by the owner: **1, toolbar and inspector** ([alternatives](../../phase-0.5/mockups/batch-2/S08-pdf-editing/README.md)). Approved 2026-12-22.

![Editing](../../phase-0.5/final-design/S08-editing/S08-light-standard.png)

## Layout

Edit toolbar (select, text, image, shape, font, overlay) and an inspector for the selected object.

## Behaviour

- Arrow keys move an object by 1 pt, Shift with arrows by 10 pt. Position and size can be typed.
- Overlay only covers content; it is labelled not secure and points to Redact.
- Existing text cannot be edited in 1.0, and the app says so.
- Saving a signed file always makes a copy.

## Changed since the batch review

- Handles use the page accent, so they are clear on white in every theme.

## As built (2026-12-23)

- Three fonts that every PDF program has (Helvetica, Times, Courier) and Western letters only; the notice about Bengali shaping is not shown, because 1.0 has none.
- The inspector also has line width, fill and a button to write the words again. The height of a text box follows from its words and can only be read.
- An image goes to the middle of the visible page at once; it is chosen in the file dialog of the system.
- Objects can be changed until the document is closed. After that they are part of the page like everything else.
- Images that a file already has cannot be moved or removed ([ADR 0008](../../decisions/0008-marks-with-qpdf.md)).

## Components

Toolbar, right panel, stepper field, list, selected object, notice. Rules: [COMPONENTS.md](../COMPONENTS.md).

## Smallest window (960 × 600)

The inspector folds to an icon strip.

## States and pictures

| Shows | Theme | Window | Files |
|---|---|---|---|
| Main view | Light | 1280 × 720 | [PNG](../../phase-0.5/final-design/S08-editing/S08-light-compact.png) · [SVG](../../phase-0.5/final-design/S08-editing/S08-light-compact.svg) |
| Main view | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S08-editing/S08-light-standard.png) · [SVG](../../phase-0.5/final-design/S08-editing/S08-light-standard.svg) |
| Main view | Dark | 1280 × 720 | [PNG](../../phase-0.5/final-design/S08-editing/S08-dark-compact.png) · [SVG](../../phase-0.5/final-design/S08-editing/S08-dark-compact.svg) |
| Main view | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S08-editing/S08-dark-standard.png) · [SVG](../../phase-0.5/final-design/S08-editing/S08-dark-standard.svg) |
| Bengali | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S08-editing/S08-light-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S08-editing/S08-light-standard-bengali.svg) |
| Bengali | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S08-editing/S08-dark-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S08-editing/S08-dark-standard-bengali.svg) |
| Save a copy | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S08-editing/S08-light-standard-state-save-copy.png) · [SVG](../../phase-0.5/final-design/S08-editing/S08-light-standard-state-save-copy.svg) |
