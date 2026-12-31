# S04 Reader

Chosen by the owner: **C** ([alternatives](../../phase-0.5/mockups/batch-1/S04-pdf-reader/README.md)). Approved 2026-12-22.

![Reader](../../phase-0.5/final-design/S04-reader/S04-light-standard.png)

## Layout

Page in a focus column, progress line at the right edge with headings, quick jump box.

## Behaviour

- View: single, continuous, two pages; zoom, fit width, fit page, rotate view.
- Ctrl+G opens quick jump: type a page number or part of a heading.
- Protected files use the password dialog of S14.

## Changed since the batch review

- The earlier password card is replaced by the S14 dialog, so there is only one way to enter a password.

## Notes from building (2026-12-23)

- The toolbar has a button for the Navigator, which the pictures do not show.
- Select text is chosen at the start; the pictures show the hand.
- The pencil button of the pictures is not needed: Edit is in the list of tools at the right.
- 2026-12-23, by the owner after the first test: a print button after the Navigator, and more room in and between the buttons (32 px high, 12 px apart, 8 px in a small window).

- 2026-12-23, by the owner: a new toolbar, the same in every workspace: Navigator · save, star, print · undo, redo, find · previous and next page, page number · select, hand · zoom · fit width, page view, rotate, focus column · attachments. Below 1120 px the last ones are in More tools. Chosen from [three pictures](../changes/2026-12-23-top-bar/README.md).
- 2026-12-24, by the owner: the toolbar is only in Read. The Navigator and the attachments left it for the [left side](../changes/2026-12-24-side-panels/README.md).

## Components

Page, toolbar, focus column, search field, thumbnail. Rules: [COMPONENTS.md](../COMPONENTS.md).

## Smallest window (960 × 600)

The progress line stays; quick jump opens over the page.

## States and pictures

| Shows | Theme | Window | Files |
|---|---|---|---|
| Main view | Light | 1280 × 720 | [PNG](../../phase-0.5/final-design/S04-reader/S04-light-compact.png) · [SVG](../../phase-0.5/final-design/S04-reader/S04-light-compact.svg) |
| Main view | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S04-reader/S04-light-standard.png) · [SVG](../../phase-0.5/final-design/S04-reader/S04-light-standard.svg) |
| Main view | Dark | 1280 × 720 | [PNG](../../phase-0.5/final-design/S04-reader/S04-dark-compact.png) · [SVG](../../phase-0.5/final-design/S04-reader/S04-dark-compact.svg) |
| Main view | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S04-reader/S04-dark-standard.png) · [SVG](../../phase-0.5/final-design/S04-reader/S04-dark-standard.svg) |
| Bengali | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S04-reader/S04-light-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S04-reader/S04-light-standard-bengali.svg) |
| Bengali | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S04-reader/S04-dark-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S04-reader/S04-dark-standard-bengali.svg) |
| Main view | High contrast | 1440 × 900 | [PNG](../../phase-0.5/final-design/S04-reader/S04-hc-standard.png) · [SVG](../../phase-0.5/final-design/S04-reader/S04-hc-standard.svg) |
| Main view | Light | 960 × 600 | [PNG](../../phase-0.5/final-design/S04-reader/S04-light-minimum.png) · [SVG](../../phase-0.5/final-design/S04-reader/S04-light-minimum.svg) |
