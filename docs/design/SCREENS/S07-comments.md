# S07 Comments

Chosen by the owner: **3, review stream** ([alternatives](../../phase-0.5/mockups/batch-2/S07-annotation-commenting/README.md)). Approved 2026-12-22.

![Comments](../../phase-0.5/final-design/S07-comments/S07-light-standard.png)

## Layout

Review toolbar, page, and on the right a stream of comment threads joined to their place on the page.

## Behaviour

- Filters: All, Open, Mine, Resolved. Ctrl+Enter sends a reply, Esc cancels.
- Choosing a thread scrolls to its mark and the other way round.
- Annotations from other apps that cannot be shown are kept in the file and marked read-only.

## Changed since the batch review

- Text box, shapes and stamp are in the toolbar.
- Single-letter shortcuts (H, U, N) are dropped, because WCAG 2.1.4 asks that such keys can be changed or switched off and 1.0 has a view-only list. Ctrl+Shift+H and Ctrl+Shift+N remain.

## As built (2026-12-23)

- The order (by page, newest first) is an icon button, so that the four filters fit in one row.
- The chosen mark has a frame with handles. Arrow keys move it, Ctrl and arrow keys change its size, Delete removes it.
- Export comments (2026-12-26) shows the list as it will be written and saves it as a text file, page by page. The window follows Export text ([S18](S18-export.md)).
- Words can be chosen with the keyboard ([rules](../ACCESSIBILITY.md)); Ctrl+. goes to the toolbar beside them.
- The first Save of an original asks: Save a copy (suggested) or Replace the original. Closing with changes asks: Save, Don't save or Cancel. Both use the standard dialog.

## Components

Toolbar, filter chip, thread card, text field, floating toolbar, highlight. Rules: [COMPONENTS.md](../COMPONENTS.md).

## Smallest window (960 × 600)

The page narrows and the stream stays; it can be closed.

## States and pictures

| Shows | Theme | Window | Files |
|---|---|---|---|
| Main view | Light | 1280 × 720 | [PNG](../../phase-0.5/final-design/S07-comments/S07-light-compact.png) · [SVG](../../phase-0.5/final-design/S07-comments/S07-light-compact.svg) |
| Main view | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S07-comments/S07-light-standard.png) · [SVG](../../phase-0.5/final-design/S07-comments/S07-light-standard.svg) |
| Main view | Dark | 1280 × 720 | [PNG](../../phase-0.5/final-design/S07-comments/S07-dark-compact.png) · [SVG](../../phase-0.5/final-design/S07-comments/S07-dark-compact.svg) |
| Main view | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S07-comments/S07-dark-standard.png) · [SVG](../../phase-0.5/final-design/S07-comments/S07-dark-standard.svg) |
| Bengali | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S07-comments/S07-light-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S07-comments/S07-light-standard-bengali.svg) |
| Bengali | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S07-comments/S07-dark-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S07-comments/S07-dark-standard-bengali.svg) |
| Main view | High contrast | 1440 × 900 | [PNG](../../phase-0.5/final-design/S07-comments/S07-hc-standard.png) · [SVG](../../phase-0.5/final-design/S07-comments/S07-hc-standard.svg) |
| Main view | Light | 960 × 600 | [PNG](../../phase-0.5/final-design/S07-comments/S07-light-minimum.png) · [SVG](../../phase-0.5/final-design/S07-comments/S07-light-minimum.svg) |
| Annotation that cannot be shown | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S07-comments/S07-light-standard-state-read-only-annotation.png) · [SVG](../../phase-0.5/final-design/S07-comments/S07-light-standard-state-read-only-annotation.svg) |
