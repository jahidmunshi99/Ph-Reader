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
