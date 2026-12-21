# S09 — Page management / Organize (Batch 2)

All three alternatives sit inside the hybrid shell with **Organize** active on the rail. The **Pages** menu in the menu bar lists every page command.

## 1 — Thumbnail pane + page actions (`1-thumbnail-pane-actions/`)

- **Layout:** normal reading view. Organize toolbar: Insert, Delete, Rotate left/right, Extract, Replace, Crop, then Header & footer, Page numbers, Watermark (icon-only in Compact). Left **Pages** pane with multi-selection ("2 selected · pages 3–4").
- **Interaction:** actions apply to the pages selected in the pane. Alt+↑/↓ moves the selection. Insert opens a menu: Blank page, From file…, From scanner…, From clipboard.
- **Strength / cost:** familiar and no mode change; small thumbnails make large reorders slow.

## 2 — Page grid tool (`2-page-grid-tool/`)

- **Layout:** the reader is replaced by a responsive grid of pages. Tinted toolbar with selection count, rotate, delete, extract, insert, replace, zoom slider and **Done**. **Insert points** appear between pages on hover or keyboard focus (+ button, "Insert here (Enter)").
- **Strength / cost:** best overview for reordering; a separate mode the user must leave.

## 3 — Split view grid (`3-split-view-grid/`)

- **Layout:** grid on the left, a large **preview** of the selected page on the right (size, rotation, text or scanned), and a strip at the bottom with pages from **another open document** that can be dragged into the grid (drop line and "+ 1 page" ghost shown).
- **Strength / cost:** combines organising and inserting from other files; uses the most screen space.

## States in this batch

| Frame | Shows |
|---|---|
| `S09-1-light-standard-state-signature-warning` | Signed document: changes would invalidate 1 signature, so work continues **in a copy** |
| `S09-2-dark-standard-state-keyboard-move` | Moving a page without drag: "Move page 4 → To position 2 of 48", and the screen-reader announcement |
| `S09-3-light-compact-state-1200-pages` | 1,200-page document: zoomed-out virtualised grid, page range indicator, part chips for quick jumps |

## Accessibility and keyboard

- Reordering never requires drag: Move to position…, Alt+←/→ (one place), Alt+↑/↓ (in the pane), all in the Pages menu.
- Each move is announced ("Page 4 moved to position 2 of 48").
- Selected pages have a thick outline **and** a check mark (not colour alone).
- Grid uses grid navigation (arrow keys) with Home/End and Page Up/Down.

## macOS

⌥ replaces Alt in the move shortcuts; Pages menu in the system menu bar.
