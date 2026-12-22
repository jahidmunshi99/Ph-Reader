# Phase 0.5 — Batch 4 mockups (S17, S18, S19, S20)

- **Status:** for owner review. **Not an approved design** and not permission to start development.
- **Date:** 2026-12-22
- **Authorised by the owner:** 2026-12-22, together with the merge of Batch 3.
- **Format:** static PNG and SVG only. No JavaScript, no React, no HTML prototype, no application code, no packages added.
- **Scope:** S17–S20, as offered to and accepted by the owner. The design plan's Batch 4 row also lists S02 and S21–S24; those five screens are **not** in this batch and need their own authorisation.

## Owner's choices (2026-12-22)

| Screen | Chosen | Design |
|---|---|---|
| S17 | **2** | Properties side panel (right) |
| S18 | **1** | One dialog per format |
| S19 | **1** | Classic print dialog |
| S20 | **2** | Settings page with search |

This is a review choice, not final design approval.

## How this batch works

Same as Batches 2 and 3: the **hybrid app frame** (title bar, menu bar, document tabs, workspace rail on the left, panels on the right) is identical in every frame, and the three alternatives (**1, 2, 3**) are different designs of each screen's own content. They follow [`../../UI_UX_DESIGN_PLAN.md`](../../UI_UX_DESIGN_PLAN.md). Context panels are on the right, as the owner chose in Batch 3; the left side is for navigation.

| Screen | 1 | 2 | 3 |
|---|---|---|---|
| [S17 Document properties and metadata](S17-properties/README.md) | Tabbed properties dialog | Properties side panel | Document tab in the inspector |
| [S18 Export and conversion](S18-export-conversion/README.md) | One dialog per format | Convert page with cards | Process workspace with recipes |
| [S19 Print and print preview](S19-print/README.md) | Classic print dialog | Full-window print preview | Compact stepped sheet |
| [S20 Settings and preferences](S20-settings/README.md) | Classic preferences dialog | Settings page with search | Settings inspector beside the document |

## Recommendation

| Screen | Suggested | Why |
|---|---|---|
| S17 | 2 | Keeps the page visible and uses the right panel, like the earlier choices |
| S18 | 1 | Same dialog pattern as the chosen S10-1 and S12-1 |
| S19 | 1 | Everything needed for printing in one familiar place, with a preview |
| S20 | 2 | Eleven sections need search and room for explanations |

## What is in this batch

| | Frames |
|---|---|
| Core: 4 screens × 3 alternatives × light and dark × Compact (1280 × 720) and Standard (1440 × 900) | 48 |
| Bengali UI: every alternative | 12 |
| High contrast: S20-2 | 1 |
| States (listed in each screen README) | 19 |
| **Total** | **80 PNG + 80 SVG** |

### Naming

```
batch-4/<screen>/<1|2|3>-<name>/<screen>-<1|2|3>-<light|dark|hc>-<compact|standard>[-variant].png|.svg
```

### How to read the mockups

- Sample content (names, files, printer) is invented. Inter stands in for the OS fonts; Bengali uses Noto Sans Bengali; icons are simple line icons drawn for the mockups; the accent colour and app mark are placeholders.
- Text spacing in the app frame is slightly tighter than in Batches 1–3 because text is now measured with the real fonts. The frame design has not changed.
- Windows 11 chrome is shown, except for one macOS frame in S19.
- File sizes, page counts and progress values are illustrative.

## Accessibility summary

- Text uses the Batch 1 colour tokens; all text pairs used here are at least 4.5:1. Status is always icon + text.
- Focus rings are drawn where a field is active; dialogs keep focus inside and return it on close.
- Two known gaps are carried over to the design system (Batch 5): decorative borders are 1.4–1.6:1 (input fields already use a darker border), and S20-2 is the only high-contrast frame in this batch.

## Open questions for the owner

1. ~~Pick 1, 2 or 3 for each screen~~ (answered 2026-12-22: S17 2, S18 1, S19 1, S20 2).
2. **OCR language downloads:** the Privacy page shows “OCR language downloads — on request”. May Ph Reader download extra OCR languages when the user presses Download, or should 1.0 contain only the languages that ship with it? **Working assumption (2026-12-22, not yet an owner decision):** extra languages are downloaded only when the user asks.
3. **Changing keyboard shortcuts:** S20-1 shows users reassigning shortcuts, with conflict warnings. Should this be in 1.0, or is a read-only shortcut list enough? **Working assumption (2026-12-22, not yet an owner decision):** 1.0 has a view-only list; changing shortcuts comes after 1.0. The chosen S20-2 frames show no shortcut editing; `S20-1-dark-standard-state-shortcuts` does, and belongs to an alternative that was not chosen.

## Files index

| Screen | Alt. | Theme | Size | Language | Variant | Files |
|---|---|---|---|---|---|---|
| S17 | 1 | Dark | Compact 1280 × 720 | English | — | [PNG](S17-properties/1-tabbed-dialog/S17-1-dark-compact.png) · [SVG](S17-properties/1-tabbed-dialog/S17-1-dark-compact.svg) |
| S17 | 1 | Dark | Standard 1440 × 900 | English | — | [PNG](S17-properties/1-tabbed-dialog/S17-1-dark-standard.png) · [SVG](S17-properties/1-tabbed-dialog/S17-1-dark-standard.svg) |
| S17 | 1 | Light | Compact 1280 × 720 | English | — | [PNG](S17-properties/1-tabbed-dialog/S17-1-light-compact.png) · [SVG](S17-properties/1-tabbed-dialog/S17-1-light-compact.svg) |
| S17 | 1 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S17-properties/1-tabbed-dialog/S17-1-light-standard-bengali.png) · [SVG](S17-properties/1-tabbed-dialog/S17-1-light-standard-bengali.svg) |
| S17 | 1 | Light | Standard 1440 × 900 | English | fonts | [PNG](S17-properties/1-tabbed-dialog/S17-1-light-standard-state-fonts.png) · [SVG](S17-properties/1-tabbed-dialog/S17-1-light-standard-state-fonts.svg) |
| S17 | 1 | Light | Standard 1440 × 900 | English | — | [PNG](S17-properties/1-tabbed-dialog/S17-1-light-standard.png) · [SVG](S17-properties/1-tabbed-dialog/S17-1-light-standard.svg) |
| S17 | 2 | Dark | Compact 1280 × 720 | English | — | [PNG](S17-properties/2-properties-side-panel/S17-2-dark-compact.png) · [SVG](S17-properties/2-properties-side-panel/S17-2-dark-compact.svg) |
| S17 | 2 | Dark | Standard 1440 × 900 | English | missing metadata | [PNG](S17-properties/2-properties-side-panel/S17-2-dark-standard-state-missing-metadata.png) · [SVG](S17-properties/2-properties-side-panel/S17-2-dark-standard-state-missing-metadata.svg) |
| S17 | 2 | Dark | Standard 1440 × 900 | English | — | [PNG](S17-properties/2-properties-side-panel/S17-2-dark-standard.png) · [SVG](S17-properties/2-properties-side-panel/S17-2-dark-standard.svg) |
| S17 | 2 | Light | Compact 1280 × 720 | English | — | [PNG](S17-properties/2-properties-side-panel/S17-2-light-compact.png) · [SVG](S17-properties/2-properties-side-panel/S17-2-light-compact.svg) |
| S17 | 2 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S17-properties/2-properties-side-panel/S17-2-light-standard-bengali.png) · [SVG](S17-properties/2-properties-side-panel/S17-2-light-standard-bengali.svg) |
| S17 | 2 | Light | Standard 1440 × 900 | English | editing | [PNG](S17-properties/2-properties-side-panel/S17-2-light-standard-state-editing.png) · [SVG](S17-properties/2-properties-side-panel/S17-2-light-standard-state-editing.svg) |
| S17 | 2 | Light | Standard 1440 × 900 | English | — | [PNG](S17-properties/2-properties-side-panel/S17-2-light-standard.png) · [SVG](S17-properties/2-properties-side-panel/S17-2-light-standard.svg) |
| S17 | 3 | Dark | Compact 1280 × 720 | English | — | [PNG](S17-properties/3-document-tab-inspector/S17-3-dark-compact.png) · [SVG](S17-properties/3-document-tab-inspector/S17-3-dark-compact.svg) |
| S17 | 3 | Dark | Standard 1440 × 900 | English | xfa javascript | [PNG](S17-properties/3-document-tab-inspector/S17-3-dark-standard-state-xfa-javascript.png) · [SVG](S17-properties/3-document-tab-inspector/S17-3-dark-standard-state-xfa-javascript.svg) |
| S17 | 3 | Dark | Standard 1440 × 900 | English | — | [PNG](S17-properties/3-document-tab-inspector/S17-3-dark-standard.png) · [SVG](S17-properties/3-document-tab-inspector/S17-3-dark-standard.svg) |
| S17 | 3 | Light | Compact 1280 × 720 | English | — | [PNG](S17-properties/3-document-tab-inspector/S17-3-light-compact.png) · [SVG](S17-properties/3-document-tab-inspector/S17-3-light-compact.svg) |
| S17 | 3 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S17-properties/3-document-tab-inspector/S17-3-light-standard-bengali.png) · [SVG](S17-properties/3-document-tab-inspector/S17-3-light-standard-bengali.svg) |
| S17 | 3 | Light | Standard 1440 × 900 | English | remove hidden info | [PNG](S17-properties/3-document-tab-inspector/S17-3-light-standard-state-remove-hidden-info.png) · [SVG](S17-properties/3-document-tab-inspector/S17-3-light-standard-state-remove-hidden-info.svg) |
| S17 | 3 | Light | Standard 1440 × 900 | English | — | [PNG](S17-properties/3-document-tab-inspector/S17-3-light-standard.png) · [SVG](S17-properties/3-document-tab-inspector/S17-3-light-standard.svg) |
| S18 | 1 | Dark | Compact 1280 × 720 | English | — | [PNG](S18-export-conversion/1-format-dialogs/S18-1-dark-compact.png) · [SVG](S18-export-conversion/1-format-dialogs/S18-1-dark-compact.svg) |
| S18 | 1 | Dark | Standard 1440 × 900 | English | progress | [PNG](S18-export-conversion/1-format-dialogs/S18-1-dark-standard-state-progress.png) · [SVG](S18-export-conversion/1-format-dialogs/S18-1-dark-standard-state-progress.svg) |
| S18 | 1 | Dark | Standard 1440 × 900 | English | — | [PNG](S18-export-conversion/1-format-dialogs/S18-1-dark-standard.png) · [SVG](S18-export-conversion/1-format-dialogs/S18-1-dark-standard.svg) |
| S18 | 1 | Light | Compact 1280 × 720 | English | — | [PNG](S18-export-conversion/1-format-dialogs/S18-1-light-compact.png) · [SVG](S18-export-conversion/1-format-dialogs/S18-1-light-compact.svg) |
| S18 | 1 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S18-export-conversion/1-format-dialogs/S18-1-light-standard-bengali.png) · [SVG](S18-export-conversion/1-format-dialogs/S18-1-light-standard-bengali.svg) |
| S18 | 1 | Light | Standard 1440 × 900 | English | libreoffice missing | [PNG](S18-export-conversion/1-format-dialogs/S18-1-light-standard-state-libreoffice-missing.png) · [SVG](S18-export-conversion/1-format-dialogs/S18-1-light-standard-state-libreoffice-missing.svg) |
| S18 | 1 | Light | Standard 1440 × 900 | English | — | [PNG](S18-export-conversion/1-format-dialogs/S18-1-light-standard.png) · [SVG](S18-export-conversion/1-format-dialogs/S18-1-light-standard.svg) |
| S18 | 2 | Dark | Compact 1280 × 720 | English | — | [PNG](S18-export-conversion/2-convert-cards/S18-2-dark-compact.png) · [SVG](S18-export-conversion/2-convert-cards/S18-2-dark-compact.svg) |
| S18 | 2 | Dark | Standard 1440 × 900 | English | — | [PNG](S18-export-conversion/2-convert-cards/S18-2-dark-standard.png) · [SVG](S18-export-conversion/2-convert-cards/S18-2-dark-standard.svg) |
| S18 | 2 | Light | Compact 1280 × 720 | English | — | [PNG](S18-export-conversion/2-convert-cards/S18-2-light-compact.png) · [SVG](S18-export-conversion/2-convert-cards/S18-2-light-compact.svg) |
| S18 | 2 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S18-export-conversion/2-convert-cards/S18-2-light-standard-bengali.png) · [SVG](S18-export-conversion/2-convert-cards/S18-2-light-standard-bengali.svg) |
| S18 | 2 | Light | Standard 1440 × 900 | English | libreoffice found | [PNG](S18-export-conversion/2-convert-cards/S18-2-light-standard-state-libreoffice-found.png) · [SVG](S18-export-conversion/2-convert-cards/S18-2-light-standard-state-libreoffice-found.svg) |
| S18 | 2 | Light | Standard 1440 × 900 | English | — | [PNG](S18-export-conversion/2-convert-cards/S18-2-light-standard.png) · [SVG](S18-export-conversion/2-convert-cards/S18-2-light-standard.svg) |
| S18 | 3 | Dark | Compact 1280 × 720 | English | — | [PNG](S18-export-conversion/3-process-recipes/S18-3-dark-compact.png) · [SVG](S18-export-conversion/3-process-recipes/S18-3-dark-compact.svg) |
| S18 | 3 | Dark | Standard 1440 × 900 | English | batch one failed | [PNG](S18-export-conversion/3-process-recipes/S18-3-dark-standard-state-batch-one-failed.png) · [SVG](S18-export-conversion/3-process-recipes/S18-3-dark-standard-state-batch-one-failed.svg) |
| S18 | 3 | Dark | Standard 1440 × 900 | English | — | [PNG](S18-export-conversion/3-process-recipes/S18-3-dark-standard.png) · [SVG](S18-export-conversion/3-process-recipes/S18-3-dark-standard.svg) |
| S18 | 3 | Light | Compact 1280 × 720 | English | — | [PNG](S18-export-conversion/3-process-recipes/S18-3-light-compact.png) · [SVG](S18-export-conversion/3-process-recipes/S18-3-light-compact.svg) |
| S18 | 3 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S18-export-conversion/3-process-recipes/S18-3-light-standard-bengali.png) · [SVG](S18-export-conversion/3-process-recipes/S18-3-light-standard-bengali.svg) |
| S18 | 3 | Light | Standard 1440 × 900 | English | — | [PNG](S18-export-conversion/3-process-recipes/S18-3-light-standard.png) · [SVG](S18-export-conversion/3-process-recipes/S18-3-light-standard.svg) |
| S19 | 1 | Dark | Compact 1280 × 720 | English | — | [PNG](S19-print/1-classic-dialog/S19-1-dark-compact.png) · [SVG](S19-print/1-classic-dialog/S19-1-dark-compact.svg) |
| S19 | 1 | Dark | Standard 1440 × 900 | English | — | [PNG](S19-print/1-classic-dialog/S19-1-dark-standard.png) · [SVG](S19-print/1-classic-dialog/S19-1-dark-standard.svg) |
| S19 | 1 | Light | Compact 1280 × 720 | English | — | [PNG](S19-print/1-classic-dialog/S19-1-light-compact.png) · [SVG](S19-print/1-classic-dialog/S19-1-light-compact.svg) |
| S19 | 1 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S19-print/1-classic-dialog/S19-1-light-standard-bengali.png) · [SVG](S19-print/1-classic-dialog/S19-1-light-standard-bengali.svg) |
| S19 | 1 | Light | Standard 1440 × 900 | English | no printer | [PNG](S19-print/1-classic-dialog/S19-1-light-standard-state-no-printer.png) · [SVG](S19-print/1-classic-dialog/S19-1-light-standard-state-no-printer.svg) |
| S19 | 1 | Light | Standard 1440 × 900 | English | — | [PNG](S19-print/1-classic-dialog/S19-1-light-standard.png) · [SVG](S19-print/1-classic-dialog/S19-1-light-standard.svg) |
| S19 | 2 | Dark | Compact 1280 × 720 | English | — | [PNG](S19-print/2-full-window-preview/S19-2-dark-compact.png) · [SVG](S19-print/2-full-window-preview/S19-2-dark-compact.svg) |
| S19 | 2 | Dark | Standard 1440 × 900 | English | printing | [PNG](S19-print/2-full-window-preview/S19-2-dark-standard-state-printing.png) · [SVG](S19-print/2-full-window-preview/S19-2-dark-standard-state-printing.svg) |
| S19 | 2 | Dark | Standard 1440 × 900 | English | — | [PNG](S19-print/2-full-window-preview/S19-2-dark-standard.png) · [SVG](S19-print/2-full-window-preview/S19-2-dark-standard.svg) |
| S19 | 2 | Light | Compact 1280 × 720 | English | — | [PNG](S19-print/2-full-window-preview/S19-2-light-compact.png) · [SVG](S19-print/2-full-window-preview/S19-2-light-compact.svg) |
| S19 | 2 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S19-print/2-full-window-preview/S19-2-light-standard-bengali.png) · [SVG](S19-print/2-full-window-preview/S19-2-light-standard-bengali.svg) |
| S19 | 2 | Light | Standard 1440 × 900 | English | two per sheet | [PNG](S19-print/2-full-window-preview/S19-2-light-standard-state-two-per-sheet.png) · [SVG](S19-print/2-full-window-preview/S19-2-light-standard-state-two-per-sheet.svg) |
| S19 | 2 | Light | Standard 1440 × 900 | English | — | [PNG](S19-print/2-full-window-preview/S19-2-light-standard.png) · [SVG](S19-print/2-full-window-preview/S19-2-light-standard.svg) |
| S19 | 3 | Dark | Compact 1280 × 720 | English | — | [PNG](S19-print/3-stepped-sheet/S19-3-dark-compact.png) · [SVG](S19-print/3-stepped-sheet/S19-3-dark-compact.svg) |
| S19 | 3 | Dark | Standard 1440 × 900 | English | — | [PNG](S19-print/3-stepped-sheet/S19-3-dark-standard.png) · [SVG](S19-print/3-stepped-sheet/S19-3-dark-standard.svg) |
| S19 | 3 | Light | Compact 1280 × 720 | English | — | [PNG](S19-print/3-stepped-sheet/S19-3-light-compact.png) · [SVG](S19-print/3-stepped-sheet/S19-3-light-compact.svg) |
| S19 | 3 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S19-print/3-stepped-sheet/S19-3-light-standard-bengali.png) · [SVG](S19-print/3-stepped-sheet/S19-3-light-standard-bengali.svg) |
| S19 | 3 | Light | Standard 1440 × 900 + macOS menu bar | English | macos handoff | [PNG](S19-print/3-stepped-sheet/S19-3-light-standard-state-macos-handoff.png) · [SVG](S19-print/3-stepped-sheet/S19-3-light-standard-state-macos-handoff.svg) |
| S19 | 3 | Light | Standard 1440 × 900 | English | — | [PNG](S19-print/3-stepped-sheet/S19-3-light-standard.png) · [SVG](S19-print/3-stepped-sheet/S19-3-light-standard.svg) |
| S20 | 1 | Dark | Compact 1280 × 720 | English | — | [PNG](S20-settings/1-preferences-dialog/S20-1-dark-compact.png) · [SVG](S20-settings/1-preferences-dialog/S20-1-dark-compact.svg) |
| S20 | 1 | Dark | Standard 1440 × 900 | English | shortcuts | [PNG](S20-settings/1-preferences-dialog/S20-1-dark-standard-state-shortcuts.png) · [SVG](S20-settings/1-preferences-dialog/S20-1-dark-standard-state-shortcuts.svg) |
| S20 | 1 | Dark | Standard 1440 × 900 | English | — | [PNG](S20-settings/1-preferences-dialog/S20-1-dark-standard.png) · [SVG](S20-settings/1-preferences-dialog/S20-1-dark-standard.svg) |
| S20 | 1 | Light | Compact 1280 × 720 | English | — | [PNG](S20-settings/1-preferences-dialog/S20-1-light-compact.png) · [SVG](S20-settings/1-preferences-dialog/S20-1-light-compact.svg) |
| S20 | 1 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S20-settings/1-preferences-dialog/S20-1-light-standard-bengali.png) · [SVG](S20-settings/1-preferences-dialog/S20-1-light-standard-bengali.svg) |
| S20 | 1 | Light | Standard 1440 × 900 | English | privacy network | [PNG](S20-settings/1-preferences-dialog/S20-1-light-standard-state-privacy-network.png) · [SVG](S20-settings/1-preferences-dialog/S20-1-light-standard-state-privacy-network.svg) |
| S20 | 1 | Light | Standard 1440 × 900 | English | — | [PNG](S20-settings/1-preferences-dialog/S20-1-light-standard.png) · [SVG](S20-settings/1-preferences-dialog/S20-1-light-standard.svg) |
| S20 | 2 | Dark | Compact 1280 × 720 | English | — | [PNG](S20-settings/2-settings-page-search/S20-2-dark-compact.png) · [SVG](S20-settings/2-settings-page-search/S20-2-dark-compact.svg) |
| S20 | 2 | Dark | Standard 1440 × 900 | English | — | [PNG](S20-settings/2-settings-page-search/S20-2-dark-standard.png) · [SVG](S20-settings/2-settings-page-search/S20-2-dark-standard.svg) |
| S20 | 2 | High contrast | Standard 1440 × 900 | English | high contrast | [PNG](S20-settings/2-settings-page-search/S20-2-hc-standard-high-contrast.png) · [SVG](S20-settings/2-settings-page-search/S20-2-hc-standard-high-contrast.svg) |
| S20 | 2 | Light | Compact 1280 × 720 | English | — | [PNG](S20-settings/2-settings-page-search/S20-2-light-compact.png) · [SVG](S20-settings/2-settings-page-search/S20-2-light-compact.svg) |
| S20 | 2 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S20-settings/2-settings-page-search/S20-2-light-standard-bengali.png) · [SVG](S20-settings/2-settings-page-search/S20-2-light-standard-bengali.svg) |
| S20 | 2 | Light | Standard 1440 × 900 | English | privacy network | [PNG](S20-settings/2-settings-page-search/S20-2-light-standard-state-privacy-network.png) · [SVG](S20-settings/2-settings-page-search/S20-2-light-standard-state-privacy-network.svg) |
| S20 | 2 | Light | Standard 1440 × 900 | English | search | [PNG](S20-settings/2-settings-page-search/S20-2-light-standard-state-search.png) · [SVG](S20-settings/2-settings-page-search/S20-2-light-standard-state-search.svg) |
| S20 | 2 | Light | Standard 1440 × 900 | English | — | [PNG](S20-settings/2-settings-page-search/S20-2-light-standard.png) · [SVG](S20-settings/2-settings-page-search/S20-2-light-standard.svg) |
| S20 | 3 | Dark | Compact 1280 × 720 | English | — | [PNG](S20-settings/3-settings-inspector/S20-3-dark-compact.png) · [SVG](S20-settings/3-settings-inspector/S20-3-dark-compact.svg) |
| S20 | 3 | Dark | Standard 1440 × 900 | English | privacy network | [PNG](S20-settings/3-settings-inspector/S20-3-dark-standard-state-privacy-network.png) · [SVG](S20-settings/3-settings-inspector/S20-3-dark-standard-state-privacy-network.svg) |
| S20 | 3 | Dark | Standard 1440 × 900 | English | — | [PNG](S20-settings/3-settings-inspector/S20-3-dark-standard.png) · [SVG](S20-settings/3-settings-inspector/S20-3-dark-standard.svg) |
| S20 | 3 | Light | Compact 1280 × 720 | English | — | [PNG](S20-settings/3-settings-inspector/S20-3-light-compact.png) · [SVG](S20-settings/3-settings-inspector/S20-3-light-compact.svg) |
| S20 | 3 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S20-settings/3-settings-inspector/S20-3-light-standard-bengali.png) · [SVG](S20-settings/3-settings-inspector/S20-3-light-standard-bengali.svg) |
| S20 | 3 | Light | Standard 1440 × 900 | English | workspace settings | [PNG](S20-settings/3-settings-inspector/S20-3-light-standard-state-workspace-settings.png) · [SVG](S20-settings/3-settings-inspector/S20-3-light-standard-state-workspace-settings.svg) |
| S20 | 3 | Light | Standard 1440 × 900 | English | — | [PNG](S20-settings/3-settings-inspector/S20-3-light-standard.png) · [SVG](S20-settings/3-settings-inspector/S20-3-light-standard.svg) |
