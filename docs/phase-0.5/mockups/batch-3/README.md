# Phase 0.5 — Batch 3 mockups (S12, S13, S14, S15, S16)

- **Status:** for owner review. **Not an approved design** and not permission to start development. Batch 4 starts only after the owner reviews this batch and explicitly authorises it.
- **Date:** 2026-12-21
- **Authorised by the owner:** 2026-12-21, after choosing the Batch 2 designs (and keeping Overlay in 1.0).
- **Format:** static PNG and SVG only. No JavaScript, no React, no HTML prototype, no application code, no packages added.

## Owner's choices (2026-12-22)

| Screen | Chosen | Design |
|---|---|---|
| S12 OCR | **1** | OCR dialog |
| S13 Forms | **1** | Forms toolbar + field list, **list moved to the right** (revision 1) |
| S14 Password and encryption | **1** | Protect toolbar + Security properties dialog |
| S15 Redaction | **1** | Marking tools in the toolbar, **marks list moved to the right** (revision 1) |
| S16 Signatures | **3** | Signature inspector with revision timeline |

**Revision 1 (2026-12-22):** following the owner's notes, the S13-1 field list and the S15-1 marks list now sit in the **right** panel, like the other chosen designs (left side = navigation and thumbnails, right side = one context panel). All S13-1 and S15-1 frames were redrawn. This is a review choice, not final design approval.

## How this batch works

Same as Batch 2: the **hybrid app frame** (title bar + menu bar + document tabs on top, workspace rail on the left, panels on the right) is identical in every frame, and the three alternatives (**1, 2, 3**) are different designs of each screen's own content. They follow the per-screen alternatives in [`../../UI_UX_DESIGN_PLAN.md`](../../UI_UX_DESIGN_PLAN.md). Numbers are per screen.

| Screen | 1 | 2 | 3 |
|---|---|---|---|
| [S12 OCR](S12-ocr/README.md) | OCR dialog | OCR mode with word review | Process queue with scan and text side by side |
| [S13 Forms](S13-forms/README.md) | Forms toolbar + field list (right) | Automatic form bar | Form fill inspector |
| [S14 Password and encryption](S14-security-password/README.md) | Protect toolbar + Security dialog | Protect tool cards + guided flow | Security checklist inspector |
| [S15 Redaction](S15-redaction/README.md) | Redact group + marks list (right) | Stepper: Mark → Review → Apply & verify | Split before/after review |
| [S16 Signatures](S16-signatures/README.md) | Signature pane + banner | Tool cards + report panel | Inspector with revision timeline |

## What is in this batch

| | Frames |
|---|---|
| Core: 5 screens × 3 alternatives × light and dark × Compact (1280 × 720) and Standard (1440 × 900) | 60 |
| Bengali UI: S12 and S13 all alternatives; S14-1, S15-2, S16-3 | 9 |
| High contrast: S15-2 | 1 |
| States: OCR progress, OCR language missing, form validation errors, XFA view only, signature field, password prompt, remove-password signature warning, permissions-not-security, redaction confirm, verification report, verification failed, visual signature, trust unknown, modified after signing | 14 |
| **Total** | **84 PNG + 84 SVG** |

### Naming

```
batch-3/<screen>/<1|2|3>-<name>/<screen>-<1|2|3>-<light|dark|hc>-<compact|standard>[-variant].png|.svg
```

### How to read the mockups

- Same conventions as Batches 1 and 2: sample content (names, ID numbers, account numbers) is invented; Inter stands in for the OS fonts; Bengali uses Noto Sans Bengali; icons are simple line icons drawn for the mockups; the accent colour and app mark are placeholders.
- Windows 11 chrome is shown; macOS notes are in each screen README.
- Document tabs show the file each screen works on (a form, a scanned report, a signed lease).

## Rules applied in every alternative

- **Originals are never overwritten.** OCR, filled forms, password changes and redaction all save a new file.
- **OCR runs offline** on this computer; nothing is uploaded; pages that can't be processed are shown as skipped, never dropped silently.
- **XFA forms are view only** and the UI says so.
- **Permissions are not security**, and the UI says so wherever permissions appear.
- **Overlay ≠ redaction:** every redaction alternative explains that covering is not removing; redaction always ends with a verification report, and a failed verification is shown as a failure.
- **Signature warnings:** adding or removing a password and applying redactions all warn that existing digital signatures will not verify in the new file.
- **Signatures are never shown as a single "valid" badge**; the five checks are always separate, and "trust cannot be established" is said plainly.
- **Visual signatures** are always labelled "Visual signature — not a digital signature". Creating digital signatures is post-1.0.
- **Passwords are never stored.**

## Accessibility summary

- Text uses the Batch 1 colour tokens (all text pairs ≥ 4.5:1); status is always icon + text, never colour alone.
- Focus rings are shown where focus matters (dialogs, popovers, selected list items, focused fields).
- Keyboard paths exist for every flow (Tab through fields, J / K through marks, Enter / Tab / Esc in OCR correction).
- The known border-contrast gap (input borders 1.3–1.6:1) still applies and is fixed in the design system (Batch 5).

## Open questions for the owner

1. ~~Pick per screen~~ (answered 2026-12-22: S12 1, S13 1, S14 1, S15 1, S16 3).
2. ~~Visual signature in 1.0~~ (answered 2026-12-22: **keep in 1.0**, always labelled "Visual signature — not a digital signature"; digital signature creation stays post-1.0).
3. ~~OCR quality presets~~ (answered 2026-12-22: **Fast / Balanced / Best is enough**).
4. ~~Form data import/export~~ (answered 2026-12-22: **FDF/XFDF import and export moves to after 1.0**; the Import data… / Export data… buttons were removed from S13-1). Fill, print and save filled copy stay in 1.0.

## Files index

| Screen | Alt. | Theme | Size | Language | Variant | Files |
|---|---|---|---|---|---|---|
| S12 | 1 | Dark | Compact 1280 × 720 | English | — | [PNG](S12-ocr/1-ocr-dialog/S12-1-dark-compact.png) · [SVG](S12-ocr/1-ocr-dialog/S12-1-dark-compact.svg) |
| S12 | 1 | Dark | Standard 1440 × 900 | English | progress | [PNG](S12-ocr/1-ocr-dialog/S12-1-dark-standard-state-progress.png) · [SVG](S12-ocr/1-ocr-dialog/S12-1-dark-standard-state-progress.svg) |
| S12 | 1 | Dark | Standard 1440 × 900 | English | — | [PNG](S12-ocr/1-ocr-dialog/S12-1-dark-standard.png) · [SVG](S12-ocr/1-ocr-dialog/S12-1-dark-standard.svg) |
| S12 | 1 | Light | Compact 1280 × 720 | English | — | [PNG](S12-ocr/1-ocr-dialog/S12-1-light-compact.png) · [SVG](S12-ocr/1-ocr-dialog/S12-1-light-compact.svg) |
| S12 | 1 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S12-ocr/1-ocr-dialog/S12-1-light-standard-bengali.png) · [SVG](S12-ocr/1-ocr-dialog/S12-1-light-standard-bengali.svg) |
| S12 | 1 | Light | Standard 1440 × 900 | English | — | [PNG](S12-ocr/1-ocr-dialog/S12-1-light-standard.png) · [SVG](S12-ocr/1-ocr-dialog/S12-1-light-standard.svg) |
| S12 | 2 | Dark | Compact 1280 × 720 | English | — | [PNG](S12-ocr/2-ocr-mode-review/S12-2-dark-compact.png) · [SVG](S12-ocr/2-ocr-mode-review/S12-2-dark-compact.svg) |
| S12 | 2 | Dark | Standard 1440 × 900 | English | — | [PNG](S12-ocr/2-ocr-mode-review/S12-2-dark-standard.png) · [SVG](S12-ocr/2-ocr-mode-review/S12-2-dark-standard.svg) |
| S12 | 2 | Light | Compact 1280 × 720 | English | — | [PNG](S12-ocr/2-ocr-mode-review/S12-2-light-compact.png) · [SVG](S12-ocr/2-ocr-mode-review/S12-2-light-compact.svg) |
| S12 | 2 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S12-ocr/2-ocr-mode-review/S12-2-light-standard-bengali.png) · [SVG](S12-ocr/2-ocr-mode-review/S12-2-light-standard-bengali.svg) |
| S12 | 2 | Light | Standard 1440 × 900 | English | — | [PNG](S12-ocr/2-ocr-mode-review/S12-2-light-standard.png) · [SVG](S12-ocr/2-ocr-mode-review/S12-2-light-standard.svg) |
| S12 | 3 | Dark | Compact 1280 × 720 | English | — | [PNG](S12-ocr/3-process-queue/S12-3-dark-compact.png) · [SVG](S12-ocr/3-process-queue/S12-3-dark-compact.svg) |
| S12 | 3 | Dark | Standard 1440 × 900 | English | — | [PNG](S12-ocr/3-process-queue/S12-3-dark-standard.png) · [SVG](S12-ocr/3-process-queue/S12-3-dark-standard.svg) |
| S12 | 3 | Light | Compact 1280 × 720 | English | language missing | [PNG](S12-ocr/3-process-queue/S12-3-light-compact-state-language-missing.png) · [SVG](S12-ocr/3-process-queue/S12-3-light-compact-state-language-missing.svg) |
| S12 | 3 | Light | Compact 1280 × 720 | English | — | [PNG](S12-ocr/3-process-queue/S12-3-light-compact.png) · [SVG](S12-ocr/3-process-queue/S12-3-light-compact.svg) |
| S12 | 3 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S12-ocr/3-process-queue/S12-3-light-standard-bengali.png) · [SVG](S12-ocr/3-process-queue/S12-3-light-standard-bengali.svg) |
| S12 | 3 | Light | Standard 1440 × 900 | English | — | [PNG](S12-ocr/3-process-queue/S12-3-light-standard.png) · [SVG](S12-ocr/3-process-queue/S12-3-light-standard.svg) |
| S13 | 1 | Dark | Compact 1280 × 720 | English | — | [PNG](S13-forms/1-forms-toolbar-field-list/S13-1-dark-compact.png) · [SVG](S13-forms/1-forms-toolbar-field-list/S13-1-dark-compact.svg) |
| S13 | 1 | Dark | Standard 1440 × 900 | English | — | [PNG](S13-forms/1-forms-toolbar-field-list/S13-1-dark-standard.png) · [SVG](S13-forms/1-forms-toolbar-field-list/S13-1-dark-standard.svg) |
| S13 | 1 | Light | Compact 1280 × 720 | English | — | [PNG](S13-forms/1-forms-toolbar-field-list/S13-1-light-compact.png) · [SVG](S13-forms/1-forms-toolbar-field-list/S13-1-light-compact.svg) |
| S13 | 1 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S13-forms/1-forms-toolbar-field-list/S13-1-light-standard-bengali.png) · [SVG](S13-forms/1-forms-toolbar-field-list/S13-1-light-standard-bengali.svg) |
| S13 | 1 | Light | Standard 1440 × 900 | English | validation errors | [PNG](S13-forms/1-forms-toolbar-field-list/S13-1-light-standard-state-validation-errors.png) · [SVG](S13-forms/1-forms-toolbar-field-list/S13-1-light-standard-state-validation-errors.svg) |
| S13 | 1 | Light | Standard 1440 × 900 | English | — | [PNG](S13-forms/1-forms-toolbar-field-list/S13-1-light-standard.png) · [SVG](S13-forms/1-forms-toolbar-field-list/S13-1-light-standard.svg) |
| S13 | 2 | Dark | Compact 1280 × 720 | English | — | [PNG](S13-forms/2-automatic-form-bar/S13-2-dark-compact.png) · [SVG](S13-forms/2-automatic-form-bar/S13-2-dark-compact.svg) |
| S13 | 2 | Dark | Standard 1440 × 900 | English | xfa view only | [PNG](S13-forms/2-automatic-form-bar/S13-2-dark-standard-state-xfa-view-only.png) · [SVG](S13-forms/2-automatic-form-bar/S13-2-dark-standard-state-xfa-view-only.svg) |
| S13 | 2 | Dark | Standard 1440 × 900 | English | — | [PNG](S13-forms/2-automatic-form-bar/S13-2-dark-standard.png) · [SVG](S13-forms/2-automatic-form-bar/S13-2-dark-standard.svg) |
| S13 | 2 | Light | Compact 1280 × 720 | English | — | [PNG](S13-forms/2-automatic-form-bar/S13-2-light-compact.png) · [SVG](S13-forms/2-automatic-form-bar/S13-2-light-compact.svg) |
| S13 | 2 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S13-forms/2-automatic-form-bar/S13-2-light-standard-bengali.png) · [SVG](S13-forms/2-automatic-form-bar/S13-2-light-standard-bengali.svg) |
| S13 | 2 | Light | Standard 1440 × 900 | English | — | [PNG](S13-forms/2-automatic-form-bar/S13-2-light-standard.png) · [SVG](S13-forms/2-automatic-form-bar/S13-2-light-standard.svg) |
| S13 | 3 | Dark | Compact 1280 × 720 | English | — | [PNG](S13-forms/3-form-fill-inspector/S13-3-dark-compact.png) · [SVG](S13-forms/3-form-fill-inspector/S13-3-dark-compact.svg) |
| S13 | 3 | Dark | Standard 1440 × 900 | English | — | [PNG](S13-forms/3-form-fill-inspector/S13-3-dark-standard.png) · [SVG](S13-forms/3-form-fill-inspector/S13-3-dark-standard.svg) |
| S13 | 3 | Light | Compact 1280 × 720 | English | signature field | [PNG](S13-forms/3-form-fill-inspector/S13-3-light-compact-state-signature-field.png) · [SVG](S13-forms/3-form-fill-inspector/S13-3-light-compact-state-signature-field.svg) |
| S13 | 3 | Light | Compact 1280 × 720 | English | — | [PNG](S13-forms/3-form-fill-inspector/S13-3-light-compact.png) · [SVG](S13-forms/3-form-fill-inspector/S13-3-light-compact.svg) |
| S13 | 3 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S13-forms/3-form-fill-inspector/S13-3-light-standard-bengali.png) · [SVG](S13-forms/3-form-fill-inspector/S13-3-light-standard-bengali.svg) |
| S13 | 3 | Light | Standard 1440 × 900 | English | — | [PNG](S13-forms/3-form-fill-inspector/S13-3-light-standard.png) · [SVG](S13-forms/3-form-fill-inspector/S13-3-light-standard.svg) |
| S14 | 1 | Dark | Compact 1280 × 720 | English | — | [PNG](S14-security-password/1-security-dialog/S14-1-dark-compact.png) · [SVG](S14-security-password/1-security-dialog/S14-1-dark-compact.svg) |
| S14 | 1 | Dark | Standard 1440 × 900 | English | — | [PNG](S14-security-password/1-security-dialog/S14-1-dark-standard.png) · [SVG](S14-security-password/1-security-dialog/S14-1-dark-standard.svg) |
| S14 | 1 | Light | Compact 1280 × 720 | English | — | [PNG](S14-security-password/1-security-dialog/S14-1-light-compact.png) · [SVG](S14-security-password/1-security-dialog/S14-1-light-compact.svg) |
| S14 | 1 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S14-security-password/1-security-dialog/S14-1-light-standard-bengali.png) · [SVG](S14-security-password/1-security-dialog/S14-1-light-standard-bengali.svg) |
| S14 | 1 | Light | Standard 1440 × 900 | English | password prompt | [PNG](S14-security-password/1-security-dialog/S14-1-light-standard-state-password-prompt.png) · [SVG](S14-security-password/1-security-dialog/S14-1-light-standard-state-password-prompt.svg) |
| S14 | 1 | Light | Standard 1440 × 900 | English | — | [PNG](S14-security-password/1-security-dialog/S14-1-light-standard.png) · [SVG](S14-security-password/1-security-dialog/S14-1-light-standard.svg) |
| S14 | 2 | Dark | Compact 1280 × 720 | English | — | [PNG](S14-security-password/2-protect-tool-cards/S14-2-dark-compact.png) · [SVG](S14-security-password/2-protect-tool-cards/S14-2-dark-compact.svg) |
| S14 | 2 | Dark | Standard 1440 × 900 | English | — | [PNG](S14-security-password/2-protect-tool-cards/S14-2-dark-standard.png) · [SVG](S14-security-password/2-protect-tool-cards/S14-2-dark-standard.svg) |
| S14 | 2 | Light | Compact 1280 × 720 | English | — | [PNG](S14-security-password/2-protect-tool-cards/S14-2-light-compact.png) · [SVG](S14-security-password/2-protect-tool-cards/S14-2-light-compact.svg) |
| S14 | 2 | Light | Standard 1440 × 900 | English | signature warning | [PNG](S14-security-password/2-protect-tool-cards/S14-2-light-standard-state-signature-warning.png) · [SVG](S14-security-password/2-protect-tool-cards/S14-2-light-standard-state-signature-warning.svg) |
| S14 | 2 | Light | Standard 1440 × 900 | English | — | [PNG](S14-security-password/2-protect-tool-cards/S14-2-light-standard.png) · [SVG](S14-security-password/2-protect-tool-cards/S14-2-light-standard.svg) |
| S14 | 3 | Dark | Compact 1280 × 720 | English | — | [PNG](S14-security-password/3-security-checklist-inspector/S14-3-dark-compact.png) · [SVG](S14-security-password/3-security-checklist-inspector/S14-3-dark-compact.svg) |
| S14 | 3 | Dark | Standard 1440 × 900 | English | permissions not security | [PNG](S14-security-password/3-security-checklist-inspector/S14-3-dark-standard-state-permissions-not-security.png) · [SVG](S14-security-password/3-security-checklist-inspector/S14-3-dark-standard-state-permissions-not-security.svg) |
| S14 | 3 | Dark | Standard 1440 × 900 | English | — | [PNG](S14-security-password/3-security-checklist-inspector/S14-3-dark-standard.png) · [SVG](S14-security-password/3-security-checklist-inspector/S14-3-dark-standard.svg) |
| S14 | 3 | Light | Compact 1280 × 720 | English | — | [PNG](S14-security-password/3-security-checklist-inspector/S14-3-light-compact.png) · [SVG](S14-security-password/3-security-checklist-inspector/S14-3-light-compact.svg) |
| S14 | 3 | Light | Standard 1440 × 900 | English | — | [PNG](S14-security-password/3-security-checklist-inspector/S14-3-light-standard.png) · [SVG](S14-security-password/3-security-checklist-inspector/S14-3-light-standard.svg) |
| S15 | 1 | Dark | Compact 1280 × 720 | English | — | [PNG](S15-redaction/1-redact-group-marks-list/S15-1-dark-compact.png) · [SVG](S15-redaction/1-redact-group-marks-list/S15-1-dark-compact.svg) |
| S15 | 1 | Dark | Standard 1440 × 900 | English | — | [PNG](S15-redaction/1-redact-group-marks-list/S15-1-dark-standard.png) · [SVG](S15-redaction/1-redact-group-marks-list/S15-1-dark-standard.svg) |
| S15 | 1 | Light | Compact 1280 × 720 | English | — | [PNG](S15-redaction/1-redact-group-marks-list/S15-1-light-compact.png) · [SVG](S15-redaction/1-redact-group-marks-list/S15-1-light-compact.svg) |
| S15 | 1 | Light | Standard 1440 × 900 | English | apply confirm | [PNG](S15-redaction/1-redact-group-marks-list/S15-1-light-standard-state-apply-confirm.png) · [SVG](S15-redaction/1-redact-group-marks-list/S15-1-light-standard-state-apply-confirm.svg) |
| S15 | 1 | Light | Standard 1440 × 900 | English | — | [PNG](S15-redaction/1-redact-group-marks-list/S15-1-light-standard.png) · [SVG](S15-redaction/1-redact-group-marks-list/S15-1-light-standard.svg) |
| S15 | 2 | Dark | Compact 1280 × 720 | English | — | [PNG](S15-redaction/2-stepper-mark-review-apply/S15-2-dark-compact.png) · [SVG](S15-redaction/2-stepper-mark-review-apply/S15-2-dark-compact.svg) |
| S15 | 2 | Dark | Standard 1440 × 900 | English | — | [PNG](S15-redaction/2-stepper-mark-review-apply/S15-2-dark-standard.png) · [SVG](S15-redaction/2-stepper-mark-review-apply/S15-2-dark-standard.svg) |
| S15 | 2 | High contrast | Standard 1440 × 900 | English | — | [PNG](S15-redaction/2-stepper-mark-review-apply/S15-2-hc-standard-high-contrast.png) · [SVG](S15-redaction/2-stepper-mark-review-apply/S15-2-hc-standard-high-contrast.svg) |
| S15 | 2 | Light | Compact 1280 × 720 | English | — | [PNG](S15-redaction/2-stepper-mark-review-apply/S15-2-light-compact.png) · [SVG](S15-redaction/2-stepper-mark-review-apply/S15-2-light-compact.svg) |
| S15 | 2 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S15-redaction/2-stepper-mark-review-apply/S15-2-light-standard-bengali.png) · [SVG](S15-redaction/2-stepper-mark-review-apply/S15-2-light-standard-bengali.svg) |
| S15 | 2 | Light | Standard 1440 × 900 | English | verification report | [PNG](S15-redaction/2-stepper-mark-review-apply/S15-2-light-standard-state-verification-report.png) · [SVG](S15-redaction/2-stepper-mark-review-apply/S15-2-light-standard-state-verification-report.svg) |
| S15 | 2 | Light | Standard 1440 × 900 | English | — | [PNG](S15-redaction/2-stepper-mark-review-apply/S15-2-light-standard.png) · [SVG](S15-redaction/2-stepper-mark-review-apply/S15-2-light-standard.svg) |
| S15 | 3 | Dark | Compact 1280 × 720 | English | — | [PNG](S15-redaction/3-split-before-after-review/S15-3-dark-compact.png) · [SVG](S15-redaction/3-split-before-after-review/S15-3-dark-compact.svg) |
| S15 | 3 | Dark | Standard 1440 × 900 | English | verification failed | [PNG](S15-redaction/3-split-before-after-review/S15-3-dark-standard-state-verification-failed.png) · [SVG](S15-redaction/3-split-before-after-review/S15-3-dark-standard-state-verification-failed.svg) |
| S15 | 3 | Dark | Standard 1440 × 900 | English | — | [PNG](S15-redaction/3-split-before-after-review/S15-3-dark-standard.png) · [SVG](S15-redaction/3-split-before-after-review/S15-3-dark-standard.svg) |
| S15 | 3 | Light | Compact 1280 × 720 | English | — | [PNG](S15-redaction/3-split-before-after-review/S15-3-light-compact.png) · [SVG](S15-redaction/3-split-before-after-review/S15-3-light-compact.svg) |
| S15 | 3 | Light | Standard 1440 × 900 | English | — | [PNG](S15-redaction/3-split-before-after-review/S15-3-light-standard.png) · [SVG](S15-redaction/3-split-before-after-review/S15-3-light-standard.svg) |
| S16 | 1 | Dark | Compact 1280 × 720 | English | — | [PNG](S16-signatures/1-signature-pane-banner/S16-1-dark-compact.png) · [SVG](S16-signatures/1-signature-pane-banner/S16-1-dark-compact.svg) |
| S16 | 1 | Dark | Standard 1440 × 900 | English | — | [PNG](S16-signatures/1-signature-pane-banner/S16-1-dark-standard.png) · [SVG](S16-signatures/1-signature-pane-banner/S16-1-dark-standard.svg) |
| S16 | 1 | Light | Compact 1280 × 720 | English | — | [PNG](S16-signatures/1-signature-pane-banner/S16-1-light-compact.png) · [SVG](S16-signatures/1-signature-pane-banner/S16-1-light-compact.svg) |
| S16 | 1 | Light | Standard 1440 × 900 | English | visual signature | [PNG](S16-signatures/1-signature-pane-banner/S16-1-light-standard-state-visual-signature.png) · [SVG](S16-signatures/1-signature-pane-banner/S16-1-light-standard-state-visual-signature.svg) |
| S16 | 1 | Light | Standard 1440 × 900 | English | — | [PNG](S16-signatures/1-signature-pane-banner/S16-1-light-standard.png) · [SVG](S16-signatures/1-signature-pane-banner/S16-1-light-standard.svg) |
| S16 | 2 | Dark | Compact 1280 × 720 | English | — | [PNG](S16-signatures/2-signature-tool-cards-report/S16-2-dark-compact.png) · [SVG](S16-signatures/2-signature-tool-cards-report/S16-2-dark-compact.svg) |
| S16 | 2 | Dark | Standard 1440 × 900 | English | — | [PNG](S16-signatures/2-signature-tool-cards-report/S16-2-dark-standard.png) · [SVG](S16-signatures/2-signature-tool-cards-report/S16-2-dark-standard.svg) |
| S16 | 2 | Light | Compact 1280 × 720 | English | — | [PNG](S16-signatures/2-signature-tool-cards-report/S16-2-light-compact.png) · [SVG](S16-signatures/2-signature-tool-cards-report/S16-2-light-compact.svg) |
| S16 | 2 | Light | Standard 1440 × 900 | English | trust unknown | [PNG](S16-signatures/2-signature-tool-cards-report/S16-2-light-standard-state-trust-unknown.png) · [SVG](S16-signatures/2-signature-tool-cards-report/S16-2-light-standard-state-trust-unknown.svg) |
| S16 | 2 | Light | Standard 1440 × 900 | English | — | [PNG](S16-signatures/2-signature-tool-cards-report/S16-2-light-standard.png) · [SVG](S16-signatures/2-signature-tool-cards-report/S16-2-light-standard.svg) |
| S16 | 3 | Dark | Compact 1280 × 720 | English | — | [PNG](S16-signatures/3-signature-inspector-timeline/S16-3-dark-compact.png) · [SVG](S16-signatures/3-signature-inspector-timeline/S16-3-dark-compact.svg) |
| S16 | 3 | Dark | Standard 1440 × 900 | English | modified after signing | [PNG](S16-signatures/3-signature-inspector-timeline/S16-3-dark-standard-state-modified-after-signing.png) · [SVG](S16-signatures/3-signature-inspector-timeline/S16-3-dark-standard-state-modified-after-signing.svg) |
| S16 | 3 | Dark | Standard 1440 × 900 | English | — | [PNG](S16-signatures/3-signature-inspector-timeline/S16-3-dark-standard.png) · [SVG](S16-signatures/3-signature-inspector-timeline/S16-3-dark-standard.svg) |
| S16 | 3 | Light | Compact 1280 × 720 | English | — | [PNG](S16-signatures/3-signature-inspector-timeline/S16-3-light-compact.png) · [SVG](S16-signatures/3-signature-inspector-timeline/S16-3-light-compact.svg) |
| S16 | 3 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S16-signatures/3-signature-inspector-timeline/S16-3-light-standard-bengali.png) · [SVG](S16-signatures/3-signature-inspector-timeline/S16-3-light-standard-bengali.svg) |
| S16 | 3 | Light | Standard 1440 × 900 | English | — | [PNG](S16-signatures/3-signature-inspector-timeline/S16-3-light-standard.png) · [SVG](S16-signatures/3-signature-inspector-timeline/S16-3-light-standard.svg) |
