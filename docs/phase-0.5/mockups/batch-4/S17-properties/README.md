# S17 — Document properties and metadata (Batch 4)

**Owner's choice (2026-12-22): 2**

All three alternatives sit inside the hybrid shell. For owner review; not an approved design.

## 1 — Tabbed properties dialog (`1-tabbed-dialog/`)

- **Layout:** File → Properties opens one dialog with five tabs: Description, Security, Fonts, Capabilities, Advanced. Title, author, subject and keywords are editable in place; file facts are read only.
- **Strength / cost:** Familiar and complete, and matches the dialogs chosen for S10, S12 and S14. It covers the page while open.

## 2 — Properties side panel (`2-properties-side-panel/`)

- **Layout:** A right-hand panel with collapsible sections. Read only until **Edit** is pressed. Warnings show on the closed section header (for example “1 not embedded”).
- **Strength / cost:** The page stays visible and moving between documents updates the panel. Long values are shortened in the narrow width.

## 3 — Document tab in the inspector (`3-document-tab-inspector/`)

- **Layout:** A permanent **Document** tab in the inspector of every workspace (shown here in Review). It leads with “What this file reveals” and “What this file contains”, with **Remove hidden information…** as the main action.
- **Strength / cost:** Best for privacy and always one click away. Less technical detail; the full list is behind “All properties”.

## Rules in every alternative

- Editing details and removing hidden information always **save a new file**; the original stays as it is.
- “Remove hidden information” does not touch text or images on the page; the dialog points to Redact for that.
- PDF JavaScript is never run; XFA forms are view only. Both are said plainly.

## Extra frames

| Frame | Shows |
|---|---|
| `S17-1-light-standard-bengali` | Bengali UI |
| `S17-1-light-standard-state-fonts` | Fonts tab, one font not embedded |
| `S17-2-dark-standard-state-missing-metadata` | No title or author |
| `S17-2-light-standard-bengali` | Bengali UI |
| `S17-2-light-standard-state-editing` | Editing title and author |
| `S17-3-dark-standard-state-xfa-javascript` | XFA form (view only), JavaScript ignored, unchecked signature |
| `S17-3-light-standard-bengali` | Bengali UI |
| `S17-3-light-standard-state-remove-hidden-info` | Remove hidden information: choose what to take out; saved as a new file, then checked |

## Accessibility and keyboard

Ctrl+D is proposed for Properties. Tabs move with the arrow keys; section headers are buttons that announce open or closed.

## macOS

The dialog becomes a sheet; Properties sits in the File menu.
