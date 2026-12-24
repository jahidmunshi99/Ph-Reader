# S01 Main window

Chosen by the owner: **A, in the hybrid shell** ([alternatives](../../phase-0.5/mockups/batch-1/S01-main-window-shell/README.md)). Approved 2026-12-22.

![Main window](../../phase-0.5/final-design/S01-main-window/S01-light-standard.png)

## Layout

Title bar (logo, file name, app name) · menu bar with command search · Home, Tools, the open documents, Jobs and Settings in one row · the toolbar of the active workspace · navigator on the left · page area · one context panel · list of tools on the right.

## Behaviour

- Workspaces: Ctrl+1 is Home, Ctrl+2 to Ctrl+7 are Read, Review, Edit, Organize, Protect and Process. The list of tools opens them too.
- A strip at the edge of each side hides and shows it, also with F4 (left) and Shift+F4 (right).
- Every command is in the menus and in the command palette. Every workspace has one toolbar with its own tools.
- The right side shows one panel at a time. Opening another replaces it.
- An unsaved document has a dot on its tab and a spoken "unsaved".

## Changed since the batch review

- Active workspace colour on the dark rail is brighter (7.6:1, was 2.8:1).
- Numbered callouts appear only in the `anatomy` frame.

## Changed after approval

- 2026-12-24, by the owner: no rail. The tools are in a list on the right, the navigator on the left, and both can be hidden; the toolbar for reading is only in Read. Jobs and Settings went to the tab row. Chosen from [three pictures](../changes/2026-12-24-side-panels/README.md). This replaces what the notes below say about the rail.
- 2026-12-23, by the owner: the top bar has four rows. The title bar shows the logo, the file name, a dot and Ph Reader; save, undo and redo went to the toolbar. Home left the rail and stands beside the new Tools page before the tabs. On macOS the logo comes after the system's buttons. Chosen from [three pictures](../changes/2026-12-23-top-bar/README.md). This replaces what the two notes below say about Home and the logo on macOS.
- 2026-12-23, by the owner: the logo is in the left corner of the title bar, 26 px, and goes to Home. On macOS the close, minimize and zoom buttons of the system are in that corner, so it is not shown there.
- 2026-12-22, by the owner: the title bar and the menu bar have the dark colour of the rail in both themes, with 10 px free below the menus. Home is only on the rail, without a second icon in the tab row; the tabs begin next to the rail and the row is hidden while nothing is open. Chosen from [four pictures](../changes/2026-12-22-home/README.md). The pictures still show the earlier version.

## Components

Title bar, menu bar, tabs, list of tools, toolbar, right panel, icon button, tooltip. Rules: [COMPONENTS.md](../COMPONENTS.md).

## Smallest window (960 × 600)

The list of tools shows icons only with tooltips, the navigator starts closed, command search is an icon, the right panel starts closed.

## States and pictures

| Shows | Theme | Window | Files |
|---|---|---|---|
| Main view | Light | 1280 × 720 | [PNG](../../phase-0.5/final-design/S01-main-window/S01-light-compact.png) · [SVG](../../phase-0.5/final-design/S01-main-window/S01-light-compact.svg) |
| Main view | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S01-main-window/S01-light-standard.png) · [SVG](../../phase-0.5/final-design/S01-main-window/S01-light-standard.svg) |
| Main view | Dark | 1280 × 720 | [PNG](../../phase-0.5/final-design/S01-main-window/S01-dark-compact.png) · [SVG](../../phase-0.5/final-design/S01-main-window/S01-dark-compact.svg) |
| Main view | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S01-main-window/S01-dark-standard.png) · [SVG](../../phase-0.5/final-design/S01-main-window/S01-dark-standard.svg) |
| Bengali | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S01-main-window/S01-light-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S01-main-window/S01-light-standard-bengali.svg) |
| Bengali | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S01-main-window/S01-dark-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S01-main-window/S01-dark-standard-bengali.svg) |
| Parts of the window, numbered | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S01-main-window/S01-light-standard-anatomy.png) · [SVG](../../phase-0.5/final-design/S01-main-window/S01-light-standard-anatomy.svg) |
| macOS | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S01-main-window/S01-light-standard-macos.png) · [SVG](../../phase-0.5/final-design/S01-main-window/S01-light-standard-macos.svg) |
| macOS | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S01-main-window/S01-dark-standard-macos.png) · [SVG](../../phase-0.5/final-design/S01-main-window/S01-dark-standard-macos.svg) |
| Main view | High contrast | 1440 × 900 | [PNG](../../phase-0.5/final-design/S01-main-window/S01-hc-standard.png) · [SVG](../../phase-0.5/final-design/S01-main-window/S01-hc-standard.svg) |
| Main view | Light | 960 × 600 | [PNG](../../phase-0.5/final-design/S01-main-window/S01-light-minimum.png) · [SVG](../../phase-0.5/final-design/S01-main-window/S01-light-minimum.svg) |
