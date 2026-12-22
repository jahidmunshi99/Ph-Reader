# S24 Problems and recovery

Chosen by the owner: **2, banners first** ([alternatives](../../phase-0.5/mockups/batch-5/S24-errors-recovery/README.md)). Approved 2026-12-22.

![Problems and recovery](../../phase-0.5/final-design/S24-problems/S24-light-standard.png)

## Layout

A banner under the toolbar; a dialog only when an answer is needed before work can go on.

## Behaviour

- Every message says what happened, whether the file is safe and what can be done now.
- After a crash, Home lists the unsaved work with Restore for each file.
- Banners stay until solved or closed and can be reached with F6.

## Components

Banner, dialog, primary and secondary button, link. Rules: [COMPONENTS.md](../COMPONENTS.md).

## Smallest window (960 × 600)

Text wraps and buttons move below it. Not drawn.

## States and pictures

| Shows | Theme | Window | Files |
|---|---|---|---|
| Main view | Light | 1280 × 720 | [PNG](../../phase-0.5/final-design/S24-problems/S24-light-compact.png) · [SVG](../../phase-0.5/final-design/S24-problems/S24-light-compact.svg) |
| Main view | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S24-problems/S24-light-standard.png) · [SVG](../../phase-0.5/final-design/S24-problems/S24-light-standard.svg) |
| Main view | Dark | 1280 × 720 | [PNG](../../phase-0.5/final-design/S24-problems/S24-dark-compact.png) · [SVG](../../phase-0.5/final-design/S24-problems/S24-dark-compact.svg) |
| Main view | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S24-problems/S24-dark-standard.png) · [SVG](../../phase-0.5/final-design/S24-problems/S24-dark-standard.svg) |
| Bengali | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S24-problems/S24-light-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S24-problems/S24-light-standard-bengali.svg) |
| Bengali | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S24-problems/S24-dark-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S24-problems/S24-dark-standard-bengali.svg) |
| Main view | High contrast | 1440 × 900 | [PNG](../../phase-0.5/final-design/S24-problems/S24-hc-standard.png) · [SVG](../../phase-0.5/final-design/S24-problems/S24-hc-standard.svg) |
| Helper restarted | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S24-problems/S24-light-standard-state-helper-restarted.png) · [SVG](../../phase-0.5/final-design/S24-problems/S24-light-standard-state-helper-restarted.svg) |
| Signed file warning | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S24-problems/S24-light-standard-state-signature-warning.png) · [SVG](../../phase-0.5/final-design/S24-problems/S24-light-standard-state-signature-warning.svg) |
| After a crash | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S24-problems/S24-light-standard-state-crash-recovery.png) · [SVG](../../phase-0.5/final-design/S24-problems/S24-light-standard-state-crash-recovery.svg) |
