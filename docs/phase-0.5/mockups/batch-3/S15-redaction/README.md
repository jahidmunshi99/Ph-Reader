# S15 — Redaction (Batch 3)

**Owner's choice (2026-12-22): 1**, marking tools in the toolbar and the marks list on the right.

All three alternatives sit inside the hybrid shell with **Protect** active on the rail. Every alternative states that **a black box is not redaction**: redaction deletes the text, images and data under each mark. Applying always writes a **new file**, runs a **verification** (text-extraction check), and warns that **digital signatures will not verify** in the new file. The original is never changed.

## 1 — Redact group in the Protect toolbar (`1-redact-group-marks-list/`)

- **Layout:** Mark text · Mark area · Mark search results… in the toolbar; the **Marks** pane on the right (moved from the left in revision 1, owner's note 2026-12-22) lists each mark with remove buttons and "Also remove" options (comments on marked areas, metadata, hidden layers). **Apply redactions…** opens a confirmation, then the verification report.
- **Strength / cost:** flexible and fast; review is optional.

## 2 — Stepper tool mode (`2-stepper-mark-review-apply/`)

- **Layout:** tinted mode with three steps **Mark → Review → Apply & verify**. Review cannot be skipped: Apply stays disabled until every mark is kept or removed. Marks are numbered on the page and in the review list (J / K next and previous, Enter keep).
- **Strength / cost:** safest flow with the least room for mistakes; slower for experts.

## 3 — Split before/after review (`3-split-before-after-review/`)

- **Layout:** original with marks on the left, a preview of the redacted output on the right (synced scrolling), and a **What will be removed** checklist (text, images, comments, metadata, hidden layers, attachments).
- **Strength / cost:** easiest to see exactly what the output will look like; needs a wide window.

## States in this batch

| Frame | Shows |
|---|---|
| `S15-1-light-standard-state-apply-confirm` | Confirmation: what is deleted, new file name, original unchanged, signature warning, report option |
| `S15-2-light-standard-state-verification-report` | Report: 0 of 4 marked strings found, content/metadata/comments removed, signature no longer verifies (expected), original unchanged |
| `S15-3-dark-standard-state-verification-failed` | Verification failed: a marked string is still stored in a form field; the output is not treated as redacted; flatten and apply again, or discard |
| `S15-2-light-standard-bengali` | Bengali UI and Bengali content |
| `S15-2-hc-standard-high-contrast` | High-contrast theme |

## Accessibility and keyboard

- Marks have a red outline **and** a number; the review list is the keyboard path to every mark.
- The verification result is announced; each check has text, not only an icon.
- Destructive buttons say what they do ("Apply and save new file").

## macOS

Same layouts; confirmation as a sheet.
