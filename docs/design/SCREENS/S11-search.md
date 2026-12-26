# S11 Search

Chosen by the owner: **2, right panel** ([alternatives](../../phase-0.5/mockups/batch-2/S11-search/README.md)). Approved 2026-12-22.

![Search](../../phase-0.5/final-design/S11-search/S11-light-standard.png)

## Layout

Right panel: search field, Search all open documents icon, match options, results by page.

## Behaviour

- Ctrl+F opens it. Enter and Shift+Enter move between matches.
- The icon widens the search to all open documents.
- Scanned pages are counted and text recognition is offered; they are never skipped silently.
- The current match has a stronger colour and an outline.

## Changed since the batch review

- The second search field in the toolbar is removed.

## Notes from building (2026-12-23)

- 2026-12-26: the choice **Comments** also searches comments and their answers. It is off at first. A match in a comment has a sign in the list and a frame around its mark on the page; it cannot be marked for redaction.

## Components

Right panel, search field, filter chip, list row, search match, notice. Rules: [COMPONENTS.md](../COMPONENTS.md).

## Smallest window (960 × 600)

The panel opens over the page. Not drawn.

## States and pictures

| Shows | Theme | Window | Files |
|---|---|---|---|
| Main view | Light | 1280 × 720 | [PNG](../../phase-0.5/final-design/S11-search/S11-light-compact.png) · [SVG](../../phase-0.5/final-design/S11-search/S11-light-compact.svg) |
| Main view | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S11-search/S11-light-standard.png) · [SVG](../../phase-0.5/final-design/S11-search/S11-light-standard.svg) |
| Main view | Dark | 1280 × 720 | [PNG](../../phase-0.5/final-design/S11-search/S11-dark-compact.png) · [SVG](../../phase-0.5/final-design/S11-search/S11-dark-compact.svg) |
| Main view | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S11-search/S11-dark-standard.png) · [SVG](../../phase-0.5/final-design/S11-search/S11-dark-standard.svg) |
| Bengali | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S11-search/S11-light-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S11-search/S11-light-standard-bengali.svg) |
| Bengali | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S11-search/S11-dark-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S11-search/S11-dark-standard-bengali.svg) |
| Pages without text | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S11-search/S11-light-standard-state-scanned-pages.png) · [SVG](../../phase-0.5/final-design/S11-search/S11-light-standard-state-scanned-pages.svg) |
