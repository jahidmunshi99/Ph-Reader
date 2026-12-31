# S09 Organize pages

Chosen by the owner: **1, thumbnail pane** ([alternatives](../../phase-0.5/mockups/batch-2/S09-page-management/README.md)). Approved 2026-12-22.

![Organize pages](../../phase-0.5/final-design/S09-pages/S09-light-standard.png)

## Layout

Thumbnail pane on the left, page actions in the toolbar, large page in the middle.

## Behaviour

- Actions apply to the selected pages. Shift and Ctrl select several.
- Alt+Up and Alt+Down move the selected pages; dragging is optional.
- A signed file shows a warning and continues in a copy.

## As built (2026-12-24)

- The page tools are in the one toolbar of the workspace, after save, undo and redo, as in Review and Edit.
- With no page chosen, the tools use the page that is shown. A menu chooses all, odd or even pages.
- Insert and Replace open a dialog that shows the pages of the other file and takes a page range.
- Extract saves the chosen pages as a new file and opens it. The document stays as it is.
- The last page cannot be deleted.
- A message says when pages would lose the password of their file.
- Duplicate puts a copy after each chosen page and chooses the copies. The thumbnail says of which page it is a copy.
- Crop, header and footer, page numbers and watermark work on the page itself, with their settings in the bar ([choice](../changes/2026-12-24-organize-tools/README.md)). Cancel or Esc puts the tool away.
- Header and footer, page numbers and watermark can be changed and removed later, but only when PhReader added them.
- 2026-12-31, asked for by the owner: the right mouse button, or the menu key, opens a menu on a page in the pane with Insert, Duplicate, Rotate and Delete. On a page that is not chosen it chooses that page first. Insert asks whether the pages of the file come before or after the page.
- Comments on inserted pages are in the comment list after the file is saved and opened again.

## Components

Thumbnail, toolbar, quiet button, banner. Rules: [COMPONENTS.md](../COMPONENTS.md).

## Smallest window (960 × 600)

Less used actions show icons with tooltips.

## States and pictures

| Shows | Theme | Window | Files |
|---|---|---|---|
| Main view | Light | 1280 × 720 | [PNG](../../phase-0.5/final-design/S09-pages/S09-light-compact.png) · [SVG](../../phase-0.5/final-design/S09-pages/S09-light-compact.svg) |
| Main view | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S09-pages/S09-light-standard.png) · [SVG](../../phase-0.5/final-design/S09-pages/S09-light-standard.svg) |
| Main view | Dark | 1280 × 720 | [PNG](../../phase-0.5/final-design/S09-pages/S09-dark-compact.png) · [SVG](../../phase-0.5/final-design/S09-pages/S09-dark-compact.svg) |
| Main view | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S09-pages/S09-dark-standard.png) · [SVG](../../phase-0.5/final-design/S09-pages/S09-dark-standard.svg) |
| Bengali | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S09-pages/S09-light-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S09-pages/S09-light-standard-bengali.svg) |
| Bengali | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S09-pages/S09-dark-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S09-pages/S09-dark-standard-bengali.svg) |
| Signed file warning | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S09-pages/S09-light-standard-state-signature-warning.png) · [SVG](../../phase-0.5/final-design/S09-pages/S09-light-standard-state-signature-warning.svg) |
