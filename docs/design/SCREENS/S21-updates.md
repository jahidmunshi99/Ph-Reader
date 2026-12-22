# S21 Updates

Chosen by the owner: **1, dialogs** ([alternatives](../../phase-0.5/mockups/batch-5/S21-updates/README.md)). Approved 2026-12-22.

![Updates](../../phase-0.5/final-design/S21-updates/S21-light-standard.png)

## Layout

Dialogs from Help: update found, downloading, up to date, not installed.

## Behaviour

- An automatic check only adds a mark on Settings and a row in the Help menu. It never opens a dialog.
- The download is checked against Ph Reader's signature before installing. If the check fails the file is deleted and the old version keeps working.
- The app asks before it restarts.

## Changed since the batch review

- The quiet notice is new.

## Components

Dialog, step progress, menu, rail mark, notice. Rules: [COMPONENTS.md](../COMPONENTS.md).

## Smallest window (960 × 600)

Dialogs fit; release notes scroll. Not drawn.

## States and pictures

| Shows | Theme | Window | Files |
|---|---|---|---|
| Main view | Light | 1280 × 720 | [PNG](../../phase-0.5/final-design/S21-updates/S21-light-compact.png) · [SVG](../../phase-0.5/final-design/S21-updates/S21-light-compact.svg) |
| Main view | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S21-updates/S21-light-standard.png) · [SVG](../../phase-0.5/final-design/S21-updates/S21-light-standard.svg) |
| Main view | Dark | 1280 × 720 | [PNG](../../phase-0.5/final-design/S21-updates/S21-dark-compact.png) · [SVG](../../phase-0.5/final-design/S21-updates/S21-dark-compact.svg) |
| Main view | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S21-updates/S21-dark-standard.png) · [SVG](../../phase-0.5/final-design/S21-updates/S21-dark-standard.svg) |
| Bengali | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S21-updates/S21-light-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S21-updates/S21-light-standard-bengali.svg) |
| Bengali | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S21-updates/S21-dark-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S21-updates/S21-dark-standard-bengali.svg) |
| Quiet notice of an update | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S21-updates/S21-light-standard-quiet-notice.png) · [SVG](../../phase-0.5/final-design/S21-updates/S21-light-standard-quiet-notice.svg) |
| Quiet notice, Bengali | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S21-updates/S21-light-standard-quiet-notice-bengali.png) · [SVG](../../phase-0.5/final-design/S21-updates/S21-light-standard-quiet-notice-bengali.svg) |
| Downloading | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S21-updates/S21-light-standard-state-downloading.png) · [SVG](../../phase-0.5/final-design/S21-updates/S21-light-standard-state-downloading.svg) |
| Signature check failed | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S21-updates/S21-light-standard-state-verification-failed.png) · [SVG](../../phase-0.5/final-design/S21-updates/S21-light-standard-state-verification-failed.svg) |
| Up to date | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S21-updates/S21-light-standard-state-up-to-date.png) · [SVG](../../phase-0.5/final-design/S21-updates/S21-light-standard-state-up-to-date.svg) |
