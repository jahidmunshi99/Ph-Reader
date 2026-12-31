# S23 Jobs

Chosen by the owner: **3, right panel** ([alternatives](../../phase-0.5/mockups/batch-5/S23-background-tasks/README.md)). Approved 2026-12-22.

![Jobs](../../phase-0.5/final-design/S23-jobs/S23-light-standard.png)

## Layout

Right panel opened from Jobs in the tab row: needs attention, now, finished.

## Behaviour

- The number on Jobs counts running and waiting tasks.
- Each job can be cancelled. Finished jobs offer Open and Show in folder.
- A failed job stays on top of the panel and also shows a banner.

## Changed since the batch review

- The banner for failed jobs is new.

## Built differently

- Text recognition and exports are jobs, one of each at a time. Recognised text that is not saved waits under Now.
- Show in folder is there for every new file, Open for every new document, also when its tab was closed since (2026-12-26). A failed text recognition is shown in the message over the pages of its document, a failed export in the banner.

## Components

Right panel, job row, progress, rail count, banner. Rules: [COMPONENTS.md](../COMPONENTS.md).

## Smallest window (960 × 600)

The panel opens over the page. Not drawn.

## States and pictures

| Shows | Theme | Window | Files |
|---|---|---|---|
| Main view | Light | 1280 × 720 | [PNG](../../phase-0.5/final-design/S23-jobs/S23-light-compact.png) · [SVG](../../phase-0.5/final-design/S23-jobs/S23-light-compact.svg) |
| Main view | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S23-jobs/S23-light-standard.png) · [SVG](../../phase-0.5/final-design/S23-jobs/S23-light-standard.svg) |
| Main view | Dark | 1280 × 720 | [PNG](../../phase-0.5/final-design/S23-jobs/S23-dark-compact.png) · [SVG](../../phase-0.5/final-design/S23-jobs/S23-dark-compact.svg) |
| Main view | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S23-jobs/S23-dark-standard.png) · [SVG](../../phase-0.5/final-design/S23-jobs/S23-dark-standard.svg) |
| Bengali | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S23-jobs/S23-light-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S23-jobs/S23-light-standard-bengali.svg) |
| Bengali | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S23-jobs/S23-dark-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S23-jobs/S23-dark-standard-bengali.svg) |
| One job failed | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S23-jobs/S23-light-standard-state-one-failed.png) · [SVG](../../phase-0.5/final-design/S23-jobs/S23-light-standard-state-one-failed.svg) |
| One job failed | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S23-jobs/S23-dark-standard-state-one-failed.png) · [SVG](../../phase-0.5/final-design/S23-jobs/S23-dark-standard-state-one-failed.svg) |
| One job failed, Bengali | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S23-jobs/S23-light-standard-state-one-failed-bengali.png) · [SVG](../../phase-0.5/final-design/S23-jobs/S23-light-standard-state-one-failed-bengali.svg) |
| Nothing running | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S23-jobs/S23-light-standard-state-no-jobs.png) · [SVG](../../phase-0.5/final-design/S23-jobs/S23-light-standard-state-no-jobs.svg) |
