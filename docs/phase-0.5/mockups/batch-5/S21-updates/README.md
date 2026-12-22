# S21 — Update management (Batch 5)

**Owner's choice (2026-12-22): 1**

All three alternatives sit inside the hybrid shell. For owner review; not an approved design.

## 1 — Dialogs from the Help menu (`1-update-dialogs/`)

- **Layout:** Help → Check for updates opens a dialog with the version, release notes and actions. The same dialog shows the three stages: Download, Check signature, Install.
- **Strength / cost:** Clear and familiar. It interrupts reading unless hidden, and has no place for history.

## 2 — Notification and Settings page (`2-notification-settings-page/`)

- **Layout:** A small notification announces a new version. Everything else is in the **Updates** section of the Settings page chosen in S20: status, notes, automatic checks, beta channel, history.
- **Strength / cost:** Does not interrupt, and all update controls are in one place. Reading the notes means leaving the document.

## 3 — Update side panel (`3-update-inspector/`)

- **Layout:** A badge on Settings in the rail opens a right-hand panel. The main action is **Install when I close Ph Reader**.
- **Strength / cost:** The document stays visible and nothing restarts mid-work. Needs a panel for something used rarely.

## Rules in every alternative

- Updates are installed only after their signature is checked. If the check fails, the file is deleted, nothing is installed and the current version keeps working.
- A manual check always works, also with automatic checks off.
- Nothing restarts without asking. Unsaved documents are offered for saving and running jobs finish first.
- The beta channel is off unless the user turns it on.
- macOS says plainly that the update is not notarized by Apple (ADR 0001). How macOS treats in-app updates is still to be verified in Phase 1A.

## Extra frames

| Frame | Shows |
|---|---|
| `S21-1-dark-standard-state-downloading` | Download running, with the three stages |
| `S21-1-light-standard-bengali` | Bengali UI |
| `S21-1-light-standard-state-up-to-date` | Manual check, nothing new; automatic checks off |
| `S21-1-light-standard-state-verification-failed` | Signature check failed: file deleted, nothing installed |
| `S21-2-dark-standard-state-ready-to-restart` | Downloaded and checked, ready to restart |
| `S21-2-light-standard-bengali` | Bengali UI |
| `S21-2-light-standard-state-automatic-checks-off` | Automatic checks off; manual check still works |
| `S21-2-light-standard-state-notification` | Notification over the document, badge on Settings |
| `S21-2-light-standard-state-verification-failed` | Signature check failed: file deleted, nothing installed |
| `S21-3-dark-standard-state-network-error` | github.com could not be reached |
| `S21-3-light-standard-bengali` | Bengali UI |
| `S21-3-light-standard-state-install-on-exit` | Will install when Ph Reader closes |
| `S21-3-light-standard-state-macos-not-notarized` | macOS: the update is not notarized by Apple |

## Accessibility and keyboard

The notification is announced politely and does not take focus. Progress is announced in steps, a failed check at once. Stages are shown with number or icon and text, not colour alone.

## macOS

See `S21-3-light-standard-state-macos-not-notarized`.
