# S19 — Print and print preview (Batch 4)

**Owner's choice (2026-12-22): 1**

All three alternatives sit inside the hybrid shell. For owner review; not an approved design.

## 1 — Classic print dialog (`1-classic-dialog/`)

- **Layout:** Sheet preview on the left, every option on the right, link to the Windows print dialog.
- **Strength / cost:** Everything visible at once and familiar. The densest of the three.

## 2 — Full-window print preview (`2-full-window-preview/`)

- **Layout:** The preview replaces the document view, with neighbouring sheets visible, zoom, and options in the right panel. Shows the number of paper sheets.
- **Strength / cost:** Best for checking the result, especially several pages per sheet. A bigger change of view for a quick print.

## 3 — Compact stepped sheet (`3-stepped-sheet/`)

- **Layout:** A small sheet under the toolbar: printer, pages and copies first, pages ticked on a thumbnail strip, **Layout** and **Content** folded with a summary.
- **Strength / cost:** Fastest for everyday printing and closest to macOS sheets. Less common options are one click further away.

## Rules in every alternative

- Which options are available depends on the printer and on the native print module (Phase 5).
- The system print dialog is always reachable. On macOS the last step is the macOS print window.
- Whether comments are printed is always visible before printing.

## Extra frames

| Frame | Shows |
|---|---|
| `S19-1-light-standard-bengali` | Bengali UI |
| `S19-1-light-standard-state-no-printer` | No printer set up; Print disabled with the reason and next step |
| `S19-2-dark-standard-state-printing` | Print job being sent, can be stopped |
| `S19-2-light-standard-bengali` | Bengali UI |
| `S19-2-light-standard-state-two-per-sheet` | Two pages per sheet, landscape |
| `S19-3-light-standard-bengali` | Bengali UI |
| `S19-3-light-standard-state-macos-handoff` | macOS: page choice here, then the macOS print window |

## Accessibility and keyboard

Ctrl+P opens printing; focus starts on the printer or page range. Thumbnails toggle with Space. Esc closes.

## macOS

See `S19-3-light-standard-state-macos-handoff`: after page and content choices, the macOS print window handles printer, copies and paper.
