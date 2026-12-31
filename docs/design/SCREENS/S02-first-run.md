# S02 First run

Chosen by the owner: **2, one welcome card** ([alternatives](../../phase-0.5/mockups/batch-5/S02-first-run/README.md)). Approved 2026-12-22.

![First run](../../phase-0.5/final-design/S02-first-run/S02-light-standard.png)

## Layout

One card on the empty Home page: language, appearance, privacy with the update choice, default PDF app, Start.

## Behaviour

- The app opens in English, the only interface language in 1.0 ([0007](../../decisions/0007-english-first-1-0.md)). When Bengali is added, the card changes language at once.
- The update box is never ticked in advance. "What is sent?" lists the site contacted, what is sent and what is never sent.
- Closing the card equals Start with the choices shown. A PDF can be dropped without finishing the card.

## Built

2026-12-26, as drawn, with these differences:

- No language choice, because 1.0 has only English and no language picker.
- The card is there until the question about updates is answered, so people who update from a version without that question see it once.
- "Sends" names what is really sent: only the name of the app. The drawing also named the version and the system.
- On a Mac the words tell the way in Finder; there is no button, because macOS has no such page.
- In a low window the line about dropping a file is left out.

## Components

Card, radio, checkbox, primary and secondary button, link. Rules: [COMPONENTS.md](../COMPONENTS.md).

## Smallest window (960 × 600)

The card scrolls inside the window; the title and Start stay visible.

## States and pictures

| Shows | Theme | Window | Files |
|---|---|---|---|
| Main view | Light | 1280 × 720 | [PNG](../../phase-0.5/final-design/S02-first-run/S02-light-compact.png) · [SVG](../../phase-0.5/final-design/S02-first-run/S02-light-compact.svg) |
| Main view | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S02-first-run/S02-light-standard.png) · [SVG](../../phase-0.5/final-design/S02-first-run/S02-light-standard.svg) |
| Main view | Dark | 1280 × 720 | [PNG](../../phase-0.5/final-design/S02-first-run/S02-dark-compact.png) · [SVG](../../phase-0.5/final-design/S02-first-run/S02-dark-compact.svg) |
| Main view | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S02-first-run/S02-dark-standard.png) · [SVG](../../phase-0.5/final-design/S02-first-run/S02-dark-standard.svg) |
| Bengali | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S02-first-run/S02-light-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S02-first-run/S02-light-standard-bengali.svg) |
| Bengali | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S02-first-run/S02-dark-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S02-first-run/S02-dark-standard-bengali.svg) |
| What is sent, open | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S02-first-run/S02-light-standard-state-what-is-sent.png) · [SVG](../../phase-0.5/final-design/S02-first-run/S02-light-standard-state-what-is-sent.svg) |
