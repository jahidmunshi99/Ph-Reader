# S12 — OCR / Recognise text (Batch 3)

**Owner's choice (2026-12-22): 1**

All three alternatives sit inside the hybrid shell with **Process** active on the rail. OCR always runs **on this computer** (Tesseract CLI sidecar); nothing is uploaded, and the scanned original is never changed: the result is a new searchable PDF or a .txt file.

## 1 — OCR dialog (`1-ocr-dialog/`)

- **Layout:** Process toolbar → **Recognise text…** opens a dialog: languages (Bengali, English, Manage…), pages (scanned pages only / current / range), result (searchable PDF as a new file, or plain text), quality (Fast · Balanced · Best) and a "Runs on this computer" note.
- **Progress:** after Start, a left **Recognised text** pane lists pages with status and confidence, and a toast shows overall progress with Cancel. Reading continues meanwhile.
- **Strength / cost:** simplest and most familiar; little help to fix recognition mistakes afterwards.

## 2 — OCR mode with review (`2-ocr-mode-review/`)

- **Layout:** a tinted tool mode (**Done** to finish) over the page. Low-confidence words are outlined on the scan; the right **Words to check** panel lists them with confidence bars. A correction popover shows the recognised text, a suggestion, and keys (Enter accept · Tab next · Esc skip).
- **Strength / cost:** best quality for Bengali and mixed documents; more steps than a one-shot dialog.

## 3 — Process queue (`3-process-queue/`)

- **Layout:** a queue table (page, status, language, confidence) on the left; on the right the unchanged scan above and the editable recognised text below, with uncertain words underlined. Output file and "original is never changed" note at the bottom; Pause in the toolbar.
- **Strength / cost:** good for long or many scans and for checking pages side by side; heavier screen for one page.

## States in this batch

| Frame | Shows |
|---|---|
| `S12-{1,2,3}-light-standard-bengali` | Bengali UI; Bengali correction (ভূগর্ভম্থ → ভূগর্ভস্থ) and Bengali digits |
| `S12-1-dark-standard-state-progress` | Recognition running: per-page status, confidence, progress toast with Cancel |
| `S12-3-light-compact-state-language-missing` | Bengali language data not installed: affected pages are marked Skipped (never silently), with **Open OCR languages…** |

## Accessibility and keyboard

- Progress is announced politely ("page 3 of 5"); completion is announced once.
- Low-confidence words are shown by outline **and** dashed style (not colour alone) and are listed in a panel reachable by keyboard.
- Correction popover: Enter accept, Tab next word, Esc skip; Ctrl+Enter accepts all suggestions on the page.

## macOS

Same layouts; dialogs become sheets; ⌘ shortcuts.
