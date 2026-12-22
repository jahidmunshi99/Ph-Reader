# S23 — Background tasks and notifications (Batch 5)

**Owner's choice (2026-12-22): 3**

All three alternatives sit inside the hybrid shell. For owner review; not an approved design.

## 1 — Status strip and pop-up list (`1-status-strip-popover/`)

- **Layout:** A thin strip at the bottom of the window shows the running job. Pressing it opens a list above it.
- **Strength / cost:** Progress is always visible. It adds a permanent strip that the approved frame does not have, and the list covers part of the page.

## 2 — Notifications and a Jobs page (`2-toasts-jobs-page/`)

- **Layout:** Small notifications for progress, finish and failure. **Jobs** in the rail opens a full page grouped as Needs attention, Now, Finished.
- **Strength / cost:** Hard to miss a result, and the page has room for many jobs. Notifications cover the corner of the document.

## 3 — Jobs side panel (`3-jobs-inspector/`)

- **Layout:** The count on **Jobs** in the rail opens a right-hand panel grouped as Needs attention, Now, Finished.
- **Strength / cost:** Uses what the approved frame already has and never covers the page. With the panel closed, only the number changes, so failures also need a banner (see S24-2).

## Rules in every alternative

- Every running or waiting job can be cancelled; the source file is never changed by a cancelled or failed job.
- A failure says why, that the file is unchanged, and offers a next step. It stays until the user handles it.
- Finished jobs offer Open and Show in folder.
- A notification is never the only place an error appears.

## Extra frames

| Frame | Shows |
|---|---|
| `S23-1-light-standard-bengali` | Bengali UI |
| `S23-1-light-standard-state-one-failed` | One job failed, the others continue |
| `S23-2-dark-standard-state-one-failed` | One job failed, the others continue |
| `S23-2-light-standard-bengali` | Bengali UI |
| `S23-2-light-standard-state-jobs-page` | Full Jobs page |
| `S23-3-light-standard-bengali` | Bengali UI |
| `S23-3-light-standard-state-no-jobs` | No jobs |
| `S23-3-light-standard-state-one-failed` | One job failed, the others continue |

## Accessibility and keyboard

Jobs are a list; each job's buttons follow it in the tab order. Start and finish are announced politely, failures at once. Notifications with actions do not disappear on a timer.

## macOS

“Show in folder” becomes “Show in Finder”.
