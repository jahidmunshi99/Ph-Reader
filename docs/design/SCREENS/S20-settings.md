# S20 Settings

Chosen by the owner: **2, page with search** ([alternatives](../../phase-0.5/mockups/batch-4/S20-settings/README.md)). Approved 2026-12-22.

![Settings](../../phase-0.5/final-design/S20-settings/S20-light-standard.png)

## Layout

A tab with twelve sections on the left and a search field on top.

## Behaviour

- Ctrl+, opens it. Changes save by themselves.
- Privacy and network lists every feature that uses the network.
- Updates holds the automatic check switch, beta versions and history.
- Shortcuts are a view-only list in 1.0 (working assumption).

## Changed since the batch review

- The Updates section is new; S21 needed a home for these choices.

## Built so far

- Phase 1B: search, theme, Reduce motion, Privacy and network, the shortcut list, and the places of the settings and the log under Advanced. Sections without settings say "Not built yet".
- 2026-12-25: Keep unsaved work, under Storage and history.
- 2026-12-25: Updates: state with what is new, automatic checks, beta versions and history. Privacy and network names the check.
- 2026-12-26: the rest. General has the default PDF app. Appearance has Spacing (4 px less for rows of menus, lists and Settings) and Area around pages. Reading has zoom and page view of files that are opened, Continue where I stopped, and Highlight links. OCR languages lists the two that are included. Privacy has the switches for updates and for asking before web links.
- 2026-12-31, asked for by the owner: only the chosen section is shown, not all in one long page; a search still shows the settings of all sections. A new section Print holds what the print dialog starts with.
- Language is hidden while the app has one language.
- "Open documents at" begins with Automatic (the width of the window, up to 125 %), as the reader did before, and not with Fit width as drawn.
- Left out: Space for previews and the stored size. The previews are two small pictures for each recent file, a few megabytes at most, so a limit would do nothing. OCR language downloads: both languages come with the app.

## Components

Tab, search field, settings row, switch, list, radio picture. Rules: [COMPONENTS.md](../COMPONENTS.md).

## Smallest window (960 × 600)

Section list stays; options scroll.

## States and pictures

| Shows | Theme | Window | Files |
|---|---|---|---|
| Main view | Light | 1280 × 720 | [PNG](../../phase-0.5/final-design/S20-settings/S20-light-compact.png) · [SVG](../../phase-0.5/final-design/S20-settings/S20-light-compact.svg) |
| Main view | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S20-settings/S20-light-standard.png) · [SVG](../../phase-0.5/final-design/S20-settings/S20-light-standard.svg) |
| Main view | Dark | 1280 × 720 | [PNG](../../phase-0.5/final-design/S20-settings/S20-dark-compact.png) · [SVG](../../phase-0.5/final-design/S20-settings/S20-dark-compact.svg) |
| Main view | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S20-settings/S20-dark-standard.png) · [SVG](../../phase-0.5/final-design/S20-settings/S20-dark-standard.svg) |
| Bengali | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S20-settings/S20-light-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S20-settings/S20-light-standard-bengali.svg) |
| Bengali | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S20-settings/S20-dark-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S20-settings/S20-dark-standard-bengali.svg) |
| Main view | High contrast | 1440 × 900 | [PNG](../../phase-0.5/final-design/S20-settings/S20-hc-standard.png) · [SVG](../../phase-0.5/final-design/S20-settings/S20-hc-standard.svg) |
| Main view | Light | 960 × 600 | [PNG](../../phase-0.5/final-design/S20-settings/S20-light-minimum.png) · [SVG](../../phase-0.5/final-design/S20-settings/S20-light-minimum.svg) |
| Search results | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S20-settings/S20-light-standard-state-search.png) · [SVG](../../phase-0.5/final-design/S20-settings/S20-light-standard-state-search.svg) |
| Privacy and network | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S20-settings/S20-light-standard-state-privacy-network.png) · [SVG](../../phase-0.5/final-design/S20-settings/S20-light-standard-state-privacy-network.svg) |
| Updates section | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S20-settings/S20-light-standard-updates-section.png) · [SVG](../../phase-0.5/final-design/S20-settings/S20-light-standard-updates-section.svg) |
| Updates section | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S20-settings/S20-dark-standard-updates-section.png) · [SVG](../../phase-0.5/final-design/S20-settings/S20-dark-standard-updates-section.svg) |
| Updates section, Bengali | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S20-settings/S20-light-standard-updates-section-bengali.png) · [SVG](../../phase-0.5/final-design/S20-settings/S20-light-standard-updates-section-bengali.svg) |
| Updates, automatic checks off | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S20-settings/S20-light-standard-updates-section-checks-off.png) · [SVG](../../phase-0.5/final-design/S20-settings/S20-light-standard-updates-section-checks-off.svg) |
