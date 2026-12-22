# S24 — Errors, warnings and recovery (Batch 5)

**Owner's choice (2026-12-22): 2**

All three alternatives sit inside the hybrid shell. For owner review; not an approved design.

## 1 — Dialogs (`1-dialogs/`)

- **Layout:** Each problem opens a dialog: what happened, whether the file is safe, what to do next, and **Show details**.
- **Strength / cost:** Cannot be missed. Interrupts even for small problems.

## 2 — Banners first (`2-banners-first/`)

- **Layout:** Problems appear as a banner above the page with the next step on it. A dialog appears only when a choice cannot wait, such as breaking a signature.
- **Strength / cost:** Work continues and the message stays until handled. Several banners at once would push the page down.

## 3 — Issues side panel (`3-issues-inspector/`)

- **Layout:** Problems collect as cards in a right-hand **Issues** panel, each with its own actions. Choices that cannot wait still use a dialog.
- **Strength / cost:** Best when there are several problems. The panel must open by itself for serious ones, or they could be missed.

## Rules in every alternative

- Every message says what happened, whether the original file and edits are safe, and what to do next.
- The source file is never damaged by a failed save. Each saved copy is reopened and checked; a copy that fails is deleted.
- Breaking a digital signature always needs an explicit choice, and changes go to a new file.
- Recovered work is offered, never applied or deleted without asking. It is kept only on this computer.

## Extra frames

| Frame | Shows |
|---|---|
| `S24-1-light-standard-bengali` | Bengali UI |
| `S24-1-light-standard-state-crash-recovery` | Restore unsaved work after a crash |
| `S24-1-light-standard-state-file-locked` | File is open in another program |
| `S24-1-light-standard-state-signature-warning` | Saving would break a digital signature |
| `S24-2-hc-standard-high-contrast` | High contrast |
| `S24-2-light-standard-bengali` | Bengali UI |
| `S24-2-light-standard-state-crash-recovery` | Restore unsaved work after a crash |
| `S24-2-light-standard-state-helper-restarted` | Helper program restarted; the last step was not applied |
| `S24-2-light-standard-state-signature-warning` | Saving would break a digital signature |
| `S24-3-light-standard-bengali` | Bengali UI |
| `S24-3-light-standard-state-crash-recovery` | Restore unsaved work after a crash |
| `S24-3-light-standard-state-output-check-failed` | Saved copy failed its check and was deleted |
| `S24-3-light-standard-state-signature-warning` | Saving would break a digital signature |

## Accessibility and keyboard

Dialogs move focus inside and return it on close; Esc means Cancel and never discards work. Banners are announced at once for failures and can be reached with F6.

## macOS

Dialogs become sheets on the document window.
