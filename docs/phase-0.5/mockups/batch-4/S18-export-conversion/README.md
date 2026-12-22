# S18 — Export and conversion (Batch 4)

**Owner's choice (2026-12-22): 1**

All three alternatives sit inside the hybrid shell. For owner review; not an approved design.

## 1 — One dialog per format (`1-format-dialogs/`)

- **Layout:** Each export has its own dialog, opened from the File or Tools menu. Settings on the left; preview, file names and estimated size on the right.
- **Strength / cost:** Quick when you know what you want, and consistent with S10-1 and S12-1. Users have to know the menu entry.

## 2 — Convert page with cards (`2-convert-cards/`)

- **Layout:** One Convert page with large cards in three groups (From this PDF, Make a PDF, Improve this PDF). The selected card's options are in the right panel. The office card shows whether LibreOffice is available.
- **Strength / cost:** Easiest to discover. Takes the whole window, so the document is out of sight.

## 3 — Process workspace with recipes (`3-process-recipes/`)

- **Layout:** Pick a recipe on the left, drop many files in the middle, collect results on the right. One failed file does not stop the others.
- **Strength / cost:** Best for many files. More than is needed for a single export.

## Rules in every alternative

- Results are always **new files**; the source PDF is never changed.
- LibreOffice is an external program the user installs. It is never bundled in 1.0. When it is missing, Ph Reader explains why and offers a link, Check again and Choose location.
- Office conversion always carries a fidelity warning.
- “Make file smaller” is the basic, lossless qpdf optimisation. Image recompression is not promised for 1.0.

## Extra frames

| Frame | Shows |
|---|---|
| `S18-1-dark-standard-state-progress` | Export running; can continue in the background |
| `S18-1-light-standard-bengali` | Bengali UI |
| `S18-1-light-standard-state-libreoffice-missing` | LibreOffice not found: what it is, where to get it, Check again, Choose location |
| `S18-2-light-standard-bengali` | Bengali UI |
| `S18-2-light-standard-state-libreoffice-found` | LibreOffice found, with the fidelity warning |
| `S18-3-dark-standard-state-batch-one-failed` | Batch running, one file failed, the rest continue |
| `S18-3-light-standard-bengali` | Bengali UI |

## Accessibility and keyboard

Every drag-and-drop area has an Add files… button. Cards and recipes are single-choice lists moved with the arrow keys. Progress is announced politely, failures at once.

## macOS

Dialogs become sheets; “Show in folder” becomes “Show in Finder”.
