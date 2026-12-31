# S21 Updates

Chosen by the owner: **1, dialogs** ([alternatives](../../phase-0.5/mockups/batch-5/S21-updates/README.md)). Approved 2026-12-22.

![Updates](../../phase-0.5/final-design/S21-updates/S21-light-standard.png)

## Layout

Dialogs from Help: update found, downloading, up to date, not installed.

## Behaviour

- An automatic check adds a mark on Settings, a row in the Help menu and, since 2026-12-31, a banner with a button that shows what is new. It never opens a dialog. A closed banner comes back at the next start, unless the version is installed or skipped.
- The download is checked against PhReader's signature before installing. If the check fails the file is deleted and the old version keeps working.
- The app asks before it restarts.

## Changed since the batch review

- The quiet notice is new.

## As built (2026-12-25)

Built and in testing ([ADR 0018](../../decisions/0018-updates.md)).

- A finished download waits at step 3 for **Restart and install**; Later keeps it until the app is closed.
- The download can be hidden. The Help menu then shows it, and later the ready version.
- New messages: no answer from GitHub, a second window is open, and on a Mac the app must be moved to Applications first.
- Automatic checks are off until the question at the first start (S02) is answered with yes.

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
