# S10 — Combine and split files (Batch 2)

All three alternatives sit inside the hybrid shell with **Organize** active on the rail. Combine and Split are also in the Pages and Tools menus and in the command palette. Originals are never changed: results are always new files.

## 1 — Dialogs (`1-dialogs/`)

- **Combine files** dialog: file table (order, name, pages, page range, size), Add files, Add an open document, move up/down, remove; Save as; keep bookmarks; add a bookmark per file; total pages and size; warning when a password-protected file will be combined into an unprotected result.
- **Split** dialog (`-split` frame): tabs By page ranges, Every N pages, By top-level bookmarks, By file size; ranges field with example; preview list of result files; folder and file-name pattern.
- **Strength / cost:** compact and predictable; little visual feedback on page content.

## 2 — Tool pages (`2-tool-pages/`)

- **Combine:** a full-page tool with a 3-step indicator (Choose, Arrange, Save), large file cards with first-page previews and per-file page ranges, an "Add files" drop card, a **Result order** strip coloured by file, and a Summary panel with the primary button.
- **Split** (`-split` frame): all pages in a grid with coloured part bars and cut markers between pages; Tab moves between gaps, Enter toggles a cut.
- **Progress** (`-state-progress`): per-file status icons, progress bar with time left, Cancel, and the job also visible under Jobs on the rail.
- **Strength / cost:** most guided; a full page for a short task.

## 3 — Organize integration (`3-organize-integration/`)

- **Combine:** in the Organize grid, "Add a document" appends another file's pages (shown with a label and Undo). An info bar explains that saving makes one new file.
- **Split** (`-split` frame): "Split here" adds cuts between pages in the same grid; labels show where parts start; **Save parts (3)…**.
- **Strength / cost:** most direct for people already organising pages; less discoverable for first-time users.

## Accessibility and keyboard

- Reordering files works with Alt+←/→ or the move buttons; drag is optional.
- Page-range fields accept "1–5, 9, 12–end"; errors are described in text next to the field.
- Progress is announced at start, every 25 % and at completion; Cancel is always reachable.
- Part colours are paired with text labels (Part 1 · pages 1–12).

## macOS

Same layouts; dialogs become sheets attached to the window.
