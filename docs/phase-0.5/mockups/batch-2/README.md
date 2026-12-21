# Phase 0.5 — Batch 2 mockups (S07, S08, S09, S10, S11)

- **Status:** for owner review. **Not an approved design** and not permission to start development. Batch 3 starts only after the owner reviews this batch and explicitly authorises it.
- **Date:** 2026-12-21
- **Authorised by the owner:** 2026-12-21, after accepting the Batch 1 hybrid structure.
- **Format:** static PNG and SVG only. No JavaScript, no React, no HTML prototype, no application code, no packages added.

## Owner's choices (2026-12-21)

| Screen | Chosen | Design |
|---|---|---|
| S07 Annotation and commenting | **3** | Review stream with threads beside the page |
| S08 PDF editing | **1** | Edit toolbar + inspector |
| S09 Page management | **1** | Thumbnail pane + page actions |
| S10 Combine and split | **1** | Dialogs |
| S11 Search | **2** | Search panel on the right |

**Owner decisions on the open questions (2026-12-21):**

- **Overlay stays in 1.0**, labelled not secure, with the link to Redact (as in S08).
- **Search across all open documents:** not a separate workspace. The S11 search panel gets a **"Search all open documents" icon button** next to the query field; the user clicks it to widen the search. The S11-2 frames now show this button.

These choices fit together: the left side holds navigation and page thumbnails, the right side holds one context panel at a time (comment stream, edit inspector or search results), and dialogs handle one-off tasks. This is a review choice, not final design approval.

## How this batch differs from Batch 1

In Batch 1 the three alternatives (A, B, C) were three whole-app directions. The owner then accepted a single **hybrid** structure (title bar + menu bar + document tabs on top, workspace rail on the left, panels on the right, B-style Home; see [`../batch-1/README.md`](../batch-1/README.md#revision-1--owners-choices-and-the-hybrid-direction-2026-12-21)).

So in Batch 2 the **app frame is the same in every frame**, and the three alternatives (**1, 2, 3**) are genuinely different designs of each screen's own content: layout, panels, modes and flows. They follow the per-screen alternatives in [`../../UI_UX_DESIGN_PLAN.md`](../../UI_UX_DESIGN_PLAN.md), adapted to the hybrid shell. The numbers are per screen: choosing 2 for S07 does not mean choosing 2 for S08.

| Screen | 1 | 2 | 3 |
|---|---|---|---|
| [S07 Annotation and commenting](S07-annotation-commenting/README.md) | Comments pane + inspector | Comment mode (Done to finish) | Review stream with threads beside the page |
| [S08 PDF editing](S08-pdf-editing/README.md) | Edit toolbar + inspector | Edit mode with clear limits | Object layers + snapping |
| [S09 Page management](S09-page-management/README.md) | Thumbnail pane + page actions | Page grid tool | Split view grid + other-document strip |
| [S10 Combine and split](S10-combine-split/README.md) | Dialogs | Full-page tools | Inside the Organize grid |
| [S11 Search](S11-search/README.md) | Find bar + results pane | Search panel on the right | Search workspace across open documents |

## What is in this batch

| | Frames |
|---|---|
| Core: 5 screens × 3 alternatives × light and dark × Compact (1280 × 720) and Standard (1440 × 900) | 60 |
| Bengali UI: S08 and S11, all alternatives | 6 |
| High contrast (Windows contrast theme): S07, all alternatives | 3 |
| Second flows: S10 Split, all alternatives | 3 |
| States: no comments, flatten confirmation, read-only annotation, save a copy, overlay warning, signature warning, keyboard page move, 1,200 pages, combine progress, no results, scanned pages, searching | 12 |
| **Total** | **84 PNG + 84 SVG** |

### Naming

```
batch-2/<screen>/<1|2|3>-<name>/<screen>-<1|2|3>-<light|dark|hc>-<compact|standard>[-variant].png|.svg
```

### How to read the mockups

- Same conventions as Batch 1: magenta labels are review notes, not UI; sample content is invented; Inter stands in for the OS fonts; Bengali uses Noto Sans Bengali; icons are simple Lucide-like line icons drawn for the mockups.
- Accent colour and app mark are still placeholders (open question 1 from Batch 1).
- Windows 11 chrome is shown. macOS differences are written in each screen README (⌘ shortcuts, menus in the system menu bar, dialogs as sheets). The hybrid macOS frame is in Batch 1 (`S01-H-*-macos`).

## Rules applied in every alternative

- **Originals are never overwritten by default.** Flatten, split, combine and edits save to a new file; overwriting is an explicit, warned choice (S08 save state).
- **Signatures:** page changes on a signed file show a warning and continue in a copy (S09 state).
- **Overlay is not redaction:** overlays are labelled not secure and point to Redact (S08).
- **Existing-text editing is not in 1.0** and the UI says so with alternatives (S08-2).
- **Scanned pages are never silently skipped** by search; OCR is offered (S11).
- **No drag-only actions:** every reorder has keyboard and menu equivalents with screen-reader announcements (S09, S10).

## Accessibility summary

- All text uses the Batch 1 colour tokens (all text pairs ≥ 4.5:1). Search snippets use dark text on the highlight colour (≥ 10:1).
- High-contrast frames (S07) use black surfaces, white text and borders, cyan (#1AEBFF) for selection and focus; the PDF page keeps its own colours.
- Focus rings are visible on the focused control in each frame where focus matters (dialogs, lists, grid, insert point).
- The known border-contrast gap from Batch 1 (input borders 1.3–1.6:1) still applies and is fixed in the design system (Batch 5).

## Open questions for the owner

1. **Pick per screen.** For each of S07–S11, choose 1, 2 or 3 (or a mix with notes), as in Batch 1.
2. ~~S08 Overlay tool~~ (answered: keep in 1.0). **S08 Overlay tool.** Keep an Overlay tool in 1.0 at all (clearly labelled not secure), or offer only Redact? Overlay is useful for covering marks for printing but can be misused.
3. **S10 entry point.** Should Combine also be on the Home page as a popular tool (it is in the Batch 1 Home under Organize pages), or only inside Organize?
4. ~~S11 scope~~ (answered: icon button in the search panel). **S11 scope.** Is searching across all open documents (alternative 3) needed in 1.0, or is per-document search enough for now?
5. **High contrast for S01 and S04** (Batch 1 open question 5) is still open; S07 high contrast is included here.

## Files index

| Screen | Alt. | Theme | Size | Language | Variant | Files |
|---|---|---|---|---|---|---|
| S07 | 1 | Dark | Compact 1280 × 720 | English | — | [PNG](S07-annotation-commenting/1-comments-pane/S07-1-dark-compact.png) · [SVG](S07-annotation-commenting/1-comments-pane/S07-1-dark-compact.svg) |
| S07 | 1 | Dark | Standard 1440 × 900 | English | — | [PNG](S07-annotation-commenting/1-comments-pane/S07-1-dark-standard.png) · [SVG](S07-annotation-commenting/1-comments-pane/S07-1-dark-standard.svg) |
| S07 | 1 | High contrast | Standard 1440 × 900 | English | — | [PNG](S07-annotation-commenting/1-comments-pane/S07-1-hc-standard-high-contrast.png) · [SVG](S07-annotation-commenting/1-comments-pane/S07-1-hc-standard-high-contrast.svg) |
| S07 | 1 | Light | Compact 1280 × 720 | English | no comments | [PNG](S07-annotation-commenting/1-comments-pane/S07-1-light-compact-state-no-comments.png) · [SVG](S07-annotation-commenting/1-comments-pane/S07-1-light-compact-state-no-comments.svg) |
| S07 | 1 | Light | Compact 1280 × 720 | English | — | [PNG](S07-annotation-commenting/1-comments-pane/S07-1-light-compact.png) · [SVG](S07-annotation-commenting/1-comments-pane/S07-1-light-compact.svg) |
| S07 | 1 | Light | Standard 1440 × 900 | English | — | [PNG](S07-annotation-commenting/1-comments-pane/S07-1-light-standard.png) · [SVG](S07-annotation-commenting/1-comments-pane/S07-1-light-standard.svg) |
| S07 | 2 | Dark | Compact 1280 × 720 | English | — | [PNG](S07-annotation-commenting/2-comment-mode/S07-2-dark-compact.png) · [SVG](S07-annotation-commenting/2-comment-mode/S07-2-dark-compact.svg) |
| S07 | 2 | Dark | Standard 1440 × 900 | English | flatten confirm | [PNG](S07-annotation-commenting/2-comment-mode/S07-2-dark-standard-state-flatten-confirm.png) · [SVG](S07-annotation-commenting/2-comment-mode/S07-2-dark-standard-state-flatten-confirm.svg) |
| S07 | 2 | Dark | Standard 1440 × 900 | English | — | [PNG](S07-annotation-commenting/2-comment-mode/S07-2-dark-standard.png) · [SVG](S07-annotation-commenting/2-comment-mode/S07-2-dark-standard.svg) |
| S07 | 2 | High contrast | Standard 1440 × 900 | English | — | [PNG](S07-annotation-commenting/2-comment-mode/S07-2-hc-standard-high-contrast.png) · [SVG](S07-annotation-commenting/2-comment-mode/S07-2-hc-standard-high-contrast.svg) |
| S07 | 2 | Light | Compact 1280 × 720 | English | — | [PNG](S07-annotation-commenting/2-comment-mode/S07-2-light-compact.png) · [SVG](S07-annotation-commenting/2-comment-mode/S07-2-light-compact.svg) |
| S07 | 2 | Light | Standard 1440 × 900 | English | — | [PNG](S07-annotation-commenting/2-comment-mode/S07-2-light-standard.png) · [SVG](S07-annotation-commenting/2-comment-mode/S07-2-light-standard.svg) |
| S07 | 3 | Dark | Compact 1280 × 720 | English | — | [PNG](S07-annotation-commenting/3-review-stream/S07-3-dark-compact.png) · [SVG](S07-annotation-commenting/3-review-stream/S07-3-dark-compact.svg) |
| S07 | 3 | Dark | Standard 1440 × 900 | English | — | [PNG](S07-annotation-commenting/3-review-stream/S07-3-dark-standard.png) · [SVG](S07-annotation-commenting/3-review-stream/S07-3-dark-standard.svg) |
| S07 | 3 | High contrast | Standard 1440 × 900 | English | — | [PNG](S07-annotation-commenting/3-review-stream/S07-3-hc-standard-high-contrast.png) · [SVG](S07-annotation-commenting/3-review-stream/S07-3-hc-standard-high-contrast.svg) |
| S07 | 3 | Light | Compact 1280 × 720 | English | — | [PNG](S07-annotation-commenting/3-review-stream/S07-3-light-compact.png) · [SVG](S07-annotation-commenting/3-review-stream/S07-3-light-compact.svg) |
| S07 | 3 | Light | Standard 1440 × 900 | English | read only annotation | [PNG](S07-annotation-commenting/3-review-stream/S07-3-light-standard-state-read-only-annotation.png) · [SVG](S07-annotation-commenting/3-review-stream/S07-3-light-standard-state-read-only-annotation.svg) |
| S07 | 3 | Light | Standard 1440 × 900 | English | — | [PNG](S07-annotation-commenting/3-review-stream/S07-3-light-standard.png) · [SVG](S07-annotation-commenting/3-review-stream/S07-3-light-standard.svg) |
| S08 | 1 | Dark | Compact 1280 × 720 | English | — | [PNG](S08-pdf-editing/1-edit-toolbar-inspector/S08-1-dark-compact.png) · [SVG](S08-pdf-editing/1-edit-toolbar-inspector/S08-1-dark-compact.svg) |
| S08 | 1 | Dark | Standard 1440 × 900 | English | save copy | [PNG](S08-pdf-editing/1-edit-toolbar-inspector/S08-1-dark-standard-state-save-copy.png) · [SVG](S08-pdf-editing/1-edit-toolbar-inspector/S08-1-dark-standard-state-save-copy.svg) |
| S08 | 1 | Dark | Standard 1440 × 900 | English | — | [PNG](S08-pdf-editing/1-edit-toolbar-inspector/S08-1-dark-standard.png) · [SVG](S08-pdf-editing/1-edit-toolbar-inspector/S08-1-dark-standard.svg) |
| S08 | 1 | Light | Compact 1280 × 720 | English | — | [PNG](S08-pdf-editing/1-edit-toolbar-inspector/S08-1-light-compact.png) · [SVG](S08-pdf-editing/1-edit-toolbar-inspector/S08-1-light-compact.svg) |
| S08 | 1 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S08-pdf-editing/1-edit-toolbar-inspector/S08-1-light-standard-bengali.png) · [SVG](S08-pdf-editing/1-edit-toolbar-inspector/S08-1-light-standard-bengali.svg) |
| S08 | 1 | Light | Standard 1440 × 900 | English | — | [PNG](S08-pdf-editing/1-edit-toolbar-inspector/S08-1-light-standard.png) · [SVG](S08-pdf-editing/1-edit-toolbar-inspector/S08-1-light-standard.svg) |
| S08 | 2 | Dark | Compact 1280 × 720 | English | — | [PNG](S08-pdf-editing/2-edit-mode-limits/S08-2-dark-compact.png) · [SVG](S08-pdf-editing/2-edit-mode-limits/S08-2-dark-compact.svg) |
| S08 | 2 | Dark | Standard 1440 × 900 | English | — | [PNG](S08-pdf-editing/2-edit-mode-limits/S08-2-dark-standard.png) · [SVG](S08-pdf-editing/2-edit-mode-limits/S08-2-dark-standard.svg) |
| S08 | 2 | Light | Compact 1280 × 720 | English | overlay warning | [PNG](S08-pdf-editing/2-edit-mode-limits/S08-2-light-compact-state-overlay-warning.png) · [SVG](S08-pdf-editing/2-edit-mode-limits/S08-2-light-compact-state-overlay-warning.svg) |
| S08 | 2 | Light | Compact 1280 × 720 | English | — | [PNG](S08-pdf-editing/2-edit-mode-limits/S08-2-light-compact.png) · [SVG](S08-pdf-editing/2-edit-mode-limits/S08-2-light-compact.svg) |
| S08 | 2 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S08-pdf-editing/2-edit-mode-limits/S08-2-light-standard-bengali.png) · [SVG](S08-pdf-editing/2-edit-mode-limits/S08-2-light-standard-bengali.svg) |
| S08 | 2 | Light | Standard 1440 × 900 | English | — | [PNG](S08-pdf-editing/2-edit-mode-limits/S08-2-light-standard.png) · [SVG](S08-pdf-editing/2-edit-mode-limits/S08-2-light-standard.svg) |
| S08 | 3 | Dark | Compact 1280 × 720 | English | — | [PNG](S08-pdf-editing/3-object-layers/S08-3-dark-compact.png) · [SVG](S08-pdf-editing/3-object-layers/S08-3-dark-compact.svg) |
| S08 | 3 | Dark | Standard 1440 × 900 | English | — | [PNG](S08-pdf-editing/3-object-layers/S08-3-dark-standard.png) · [SVG](S08-pdf-editing/3-object-layers/S08-3-dark-standard.svg) |
| S08 | 3 | Light | Compact 1280 × 720 | English | — | [PNG](S08-pdf-editing/3-object-layers/S08-3-light-compact.png) · [SVG](S08-pdf-editing/3-object-layers/S08-3-light-compact.svg) |
| S08 | 3 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S08-pdf-editing/3-object-layers/S08-3-light-standard-bengali.png) · [SVG](S08-pdf-editing/3-object-layers/S08-3-light-standard-bengali.svg) |
| S08 | 3 | Light | Standard 1440 × 900 | English | — | [PNG](S08-pdf-editing/3-object-layers/S08-3-light-standard.png) · [SVG](S08-pdf-editing/3-object-layers/S08-3-light-standard.svg) |
| S09 | 1 | Dark | Compact 1280 × 720 | English | — | [PNG](S09-page-management/1-thumbnail-pane-actions/S09-1-dark-compact.png) · [SVG](S09-page-management/1-thumbnail-pane-actions/S09-1-dark-compact.svg) |
| S09 | 1 | Dark | Standard 1440 × 900 | English | — | [PNG](S09-page-management/1-thumbnail-pane-actions/S09-1-dark-standard.png) · [SVG](S09-page-management/1-thumbnail-pane-actions/S09-1-dark-standard.svg) |
| S09 | 1 | Light | Compact 1280 × 720 | English | — | [PNG](S09-page-management/1-thumbnail-pane-actions/S09-1-light-compact.png) · [SVG](S09-page-management/1-thumbnail-pane-actions/S09-1-light-compact.svg) |
| S09 | 1 | Light | Standard 1440 × 900 | English | signature warning | [PNG](S09-page-management/1-thumbnail-pane-actions/S09-1-light-standard-state-signature-warning.png) · [SVG](S09-page-management/1-thumbnail-pane-actions/S09-1-light-standard-state-signature-warning.svg) |
| S09 | 1 | Light | Standard 1440 × 900 | English | — | [PNG](S09-page-management/1-thumbnail-pane-actions/S09-1-light-standard.png) · [SVG](S09-page-management/1-thumbnail-pane-actions/S09-1-light-standard.svg) |
| S09 | 2 | Dark | Compact 1280 × 720 | English | — | [PNG](S09-page-management/2-page-grid-tool/S09-2-dark-compact.png) · [SVG](S09-page-management/2-page-grid-tool/S09-2-dark-compact.svg) |
| S09 | 2 | Dark | Standard 1440 × 900 | English | keyboard move | [PNG](S09-page-management/2-page-grid-tool/S09-2-dark-standard-state-keyboard-move.png) · [SVG](S09-page-management/2-page-grid-tool/S09-2-dark-standard-state-keyboard-move.svg) |
| S09 | 2 | Dark | Standard 1440 × 900 | English | — | [PNG](S09-page-management/2-page-grid-tool/S09-2-dark-standard.png) · [SVG](S09-page-management/2-page-grid-tool/S09-2-dark-standard.svg) |
| S09 | 2 | Light | Compact 1280 × 720 | English | — | [PNG](S09-page-management/2-page-grid-tool/S09-2-light-compact.png) · [SVG](S09-page-management/2-page-grid-tool/S09-2-light-compact.svg) |
| S09 | 2 | Light | Standard 1440 × 900 | English | — | [PNG](S09-page-management/2-page-grid-tool/S09-2-light-standard.png) · [SVG](S09-page-management/2-page-grid-tool/S09-2-light-standard.svg) |
| S09 | 3 | Dark | Compact 1280 × 720 | English | — | [PNG](S09-page-management/3-split-view-grid/S09-3-dark-compact.png) · [SVG](S09-page-management/3-split-view-grid/S09-3-dark-compact.svg) |
| S09 | 3 | Dark | Standard 1440 × 900 | English | — | [PNG](S09-page-management/3-split-view-grid/S09-3-dark-standard.png) · [SVG](S09-page-management/3-split-view-grid/S09-3-dark-standard.svg) |
| S09 | 3 | Light | Compact 1280 × 720 | English | 1200 pages | [PNG](S09-page-management/3-split-view-grid/S09-3-light-compact-state-1200-pages.png) · [SVG](S09-page-management/3-split-view-grid/S09-3-light-compact-state-1200-pages.svg) |
| S09 | 3 | Light | Compact 1280 × 720 | English | — | [PNG](S09-page-management/3-split-view-grid/S09-3-light-compact.png) · [SVG](S09-page-management/3-split-view-grid/S09-3-light-compact.svg) |
| S09 | 3 | Light | Standard 1440 × 900 | English | — | [PNG](S09-page-management/3-split-view-grid/S09-3-light-standard.png) · [SVG](S09-page-management/3-split-view-grid/S09-3-light-standard.svg) |
| S10 | 1 | Dark | Compact 1280 × 720 | English | — | [PNG](S10-combine-split/1-dialogs/S10-1-dark-compact.png) · [SVG](S10-combine-split/1-dialogs/S10-1-dark-compact.svg) |
| S10 | 1 | Dark | Standard 1440 × 900 | English | — | [PNG](S10-combine-split/1-dialogs/S10-1-dark-standard.png) · [SVG](S10-combine-split/1-dialogs/S10-1-dark-standard.svg) |
| S10 | 1 | Light | Compact 1280 × 720 | English | — | [PNG](S10-combine-split/1-dialogs/S10-1-light-compact.png) · [SVG](S10-combine-split/1-dialogs/S10-1-light-compact.svg) |
| S10 | 1 | Light | Standard 1440 × 900 | English | split | [PNG](S10-combine-split/1-dialogs/S10-1-light-standard-split.png) · [SVG](S10-combine-split/1-dialogs/S10-1-light-standard-split.svg) |
| S10 | 1 | Light | Standard 1440 × 900 | English | — | [PNG](S10-combine-split/1-dialogs/S10-1-light-standard.png) · [SVG](S10-combine-split/1-dialogs/S10-1-light-standard.svg) |
| S10 | 2 | Dark | Compact 1280 × 720 | English | progress | [PNG](S10-combine-split/2-tool-pages/S10-2-dark-compact-state-progress.png) · [SVG](S10-combine-split/2-tool-pages/S10-2-dark-compact-state-progress.svg) |
| S10 | 2 | Dark | Compact 1280 × 720 | English | — | [PNG](S10-combine-split/2-tool-pages/S10-2-dark-compact.png) · [SVG](S10-combine-split/2-tool-pages/S10-2-dark-compact.svg) |
| S10 | 2 | Dark | Standard 1440 × 900 | English | — | [PNG](S10-combine-split/2-tool-pages/S10-2-dark-standard.png) · [SVG](S10-combine-split/2-tool-pages/S10-2-dark-standard.svg) |
| S10 | 2 | Light | Compact 1280 × 720 | English | — | [PNG](S10-combine-split/2-tool-pages/S10-2-light-compact.png) · [SVG](S10-combine-split/2-tool-pages/S10-2-light-compact.svg) |
| S10 | 2 | Light | Standard 1440 × 900 | English | split | [PNG](S10-combine-split/2-tool-pages/S10-2-light-standard-split.png) · [SVG](S10-combine-split/2-tool-pages/S10-2-light-standard-split.svg) |
| S10 | 2 | Light | Standard 1440 × 900 | English | — | [PNG](S10-combine-split/2-tool-pages/S10-2-light-standard.png) · [SVG](S10-combine-split/2-tool-pages/S10-2-light-standard.svg) |
| S10 | 3 | Dark | Compact 1280 × 720 | English | — | [PNG](S10-combine-split/3-organize-integration/S10-3-dark-compact.png) · [SVG](S10-combine-split/3-organize-integration/S10-3-dark-compact.svg) |
| S10 | 3 | Dark | Standard 1440 × 900 | English | — | [PNG](S10-combine-split/3-organize-integration/S10-3-dark-standard.png) · [SVG](S10-combine-split/3-organize-integration/S10-3-dark-standard.svg) |
| S10 | 3 | Light | Compact 1280 × 720 | English | — | [PNG](S10-combine-split/3-organize-integration/S10-3-light-compact.png) · [SVG](S10-combine-split/3-organize-integration/S10-3-light-compact.svg) |
| S10 | 3 | Light | Standard 1440 × 900 | English | split | [PNG](S10-combine-split/3-organize-integration/S10-3-light-standard-split.png) · [SVG](S10-combine-split/3-organize-integration/S10-3-light-standard-split.svg) |
| S10 | 3 | Light | Standard 1440 × 900 | English | — | [PNG](S10-combine-split/3-organize-integration/S10-3-light-standard.png) · [SVG](S10-combine-split/3-organize-integration/S10-3-light-standard.svg) |
| S11 | 1 | Dark | Compact 1280 × 720 | English | — | [PNG](S11-search/1-find-bar-results-pane/S11-1-dark-compact.png) · [SVG](S11-search/1-find-bar-results-pane/S11-1-dark-compact.svg) |
| S11 | 1 | Dark | Standard 1440 × 900 | English | — | [PNG](S11-search/1-find-bar-results-pane/S11-1-dark-standard.png) · [SVG](S11-search/1-find-bar-results-pane/S11-1-dark-standard.svg) |
| S11 | 1 | Light | Compact 1280 × 720 | English | no results | [PNG](S11-search/1-find-bar-results-pane/S11-1-light-compact-state-no-results.png) · [SVG](S11-search/1-find-bar-results-pane/S11-1-light-compact-state-no-results.svg) |
| S11 | 1 | Light | Compact 1280 × 720 | English | — | [PNG](S11-search/1-find-bar-results-pane/S11-1-light-compact.png) · [SVG](S11-search/1-find-bar-results-pane/S11-1-light-compact.svg) |
| S11 | 1 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S11-search/1-find-bar-results-pane/S11-1-light-standard-bengali.png) · [SVG](S11-search/1-find-bar-results-pane/S11-1-light-standard-bengali.svg) |
| S11 | 1 | Light | Standard 1440 × 900 | English | — | [PNG](S11-search/1-find-bar-results-pane/S11-1-light-standard.png) · [SVG](S11-search/1-find-bar-results-pane/S11-1-light-standard.svg) |
| S11 | 2 | Dark | Compact 1280 × 720 | English | — | [PNG](S11-search/2-search-panel/S11-2-dark-compact.png) · [SVG](S11-search/2-search-panel/S11-2-dark-compact.svg) |
| S11 | 2 | Dark | Standard 1440 × 900 | English | scanned pages | [PNG](S11-search/2-search-panel/S11-2-dark-standard-state-scanned-pages.png) · [SVG](S11-search/2-search-panel/S11-2-dark-standard-state-scanned-pages.svg) |
| S11 | 2 | Dark | Standard 1440 × 900 | English | — | [PNG](S11-search/2-search-panel/S11-2-dark-standard.png) · [SVG](S11-search/2-search-panel/S11-2-dark-standard.svg) |
| S11 | 2 | Light | Compact 1280 × 720 | English | — | [PNG](S11-search/2-search-panel/S11-2-light-compact.png) · [SVG](S11-search/2-search-panel/S11-2-light-compact.svg) |
| S11 | 2 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S11-search/2-search-panel/S11-2-light-standard-bengali.png) · [SVG](S11-search/2-search-panel/S11-2-light-standard-bengali.svg) |
| S11 | 2 | Light | Standard 1440 × 900 | English | — | [PNG](S11-search/2-search-panel/S11-2-light-standard.png) · [SVG](S11-search/2-search-panel/S11-2-light-standard.svg) |
| S11 | 3 | Dark | Compact 1280 × 720 | English | — | [PNG](S11-search/3-search-workspace/S11-3-dark-compact.png) · [SVG](S11-search/3-search-workspace/S11-3-dark-compact.svg) |
| S11 | 3 | Dark | Standard 1440 × 900 | English | — | [PNG](S11-search/3-search-workspace/S11-3-dark-standard.png) · [SVG](S11-search/3-search-workspace/S11-3-dark-standard.svg) |
| S11 | 3 | Light | Compact 1280 × 720 | English | searching | [PNG](S11-search/3-search-workspace/S11-3-light-compact-state-searching.png) · [SVG](S11-search/3-search-workspace/S11-3-light-compact-state-searching.svg) |
| S11 | 3 | Light | Compact 1280 × 720 | English | — | [PNG](S11-search/3-search-workspace/S11-3-light-compact.png) · [SVG](S11-search/3-search-workspace/S11-3-light-compact.svg) |
| S11 | 3 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S11-search/3-search-workspace/S11-3-light-standard-bengali.png) · [SVG](S11-search/3-search-workspace/S11-3-light-standard-bengali.svg) |
| S11 | 3 | Light | Standard 1440 × 900 | English | — | [PNG](S11-search/3-search-workspace/S11-3-light-standard.png) · [SVG](S11-search/3-search-workspace/S11-3-light-standard.svg) |
