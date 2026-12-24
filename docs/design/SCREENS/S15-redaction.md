# S15 Redaction

Chosen by the owner: **1, marks list on the right** ([alternatives](../../phase-0.5/mockups/batch-3/S15-redaction/README.md)). Approved 2026-12-22.

![Redaction](../../phase-0.5/final-design/S15-redaction/S15-light-standard.png)

## Layout

Mark tools in the toolbar, marked areas on the page, list of marks and what else to remove on the right.

## Behaviour

- Marks stay readable with a red outline until Apply, so they never look finished.
- Apply asks once, lists what is removed, and starts with Cancel focused.
- The result is a new file and is always checked afterwards.

## Changed since the batch review

- Apply and save new file is the crimson danger button.

## As built (2026-12-24)

- The list replaces another right panel and can be hidden with its button in the toolbar.
- Mark search results opens the search. In Protect it has a button that marks everything it found in this document.
- With the keyboard: Enter on the page area places an area, the arrow keys move it, with Ctrl they change its size, Delete removes the mark.
- The dialog has a second check mark, for turning marked pages into pictures. When a page can only be cleaned that way, the dialog says so and asks before it goes on.
- The report opens when it was asked for, and always when marked words are still elsewhere, a page still shows the same image, files are attached or the check failed.
- Undo does not cover marks. Marks are lost when the document is closed.

## Components

Toolbar, redaction mark, right panel, checkbox, dialog, danger button. Rules: [COMPONENTS.md](../COMPONENTS.md).

## Smallest window (960 × 600)

The button beside Apply redactions shows and hides the list.

## States and pictures

| Shows | Theme | Window | Files |
|---|---|---|---|
| Main view | Light | 1280 × 720 | [PNG](../../phase-0.5/final-design/S15-redaction/S15-light-compact.png) · [SVG](../../phase-0.5/final-design/S15-redaction/S15-light-compact.svg) |
| Main view | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S15-redaction/S15-light-standard.png) · [SVG](../../phase-0.5/final-design/S15-redaction/S15-light-standard.svg) |
| Main view | Dark | 1280 × 720 | [PNG](../../phase-0.5/final-design/S15-redaction/S15-dark-compact.png) · [SVG](../../phase-0.5/final-design/S15-redaction/S15-dark-compact.svg) |
| Main view | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S15-redaction/S15-dark-standard.png) · [SVG](../../phase-0.5/final-design/S15-redaction/S15-dark-standard.svg) |
| Bengali | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S15-redaction/S15-light-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S15-redaction/S15-light-standard-bengali.svg) |
| Bengali | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S15-redaction/S15-dark-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S15-redaction/S15-dark-standard-bengali.svg) |
| Confirm redaction | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S15-redaction/S15-light-standard-state-apply-confirm.png) · [SVG](../../phase-0.5/final-design/S15-redaction/S15-light-standard-state-apply-confirm.svg) |
