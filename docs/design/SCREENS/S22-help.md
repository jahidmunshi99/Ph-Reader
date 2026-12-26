# S22 Help, about and licences

Chosen by the owner: **1, Help menu and windows** ([alternatives](../../phase-0.5/mockups/batch-5/S22-help-about-licences/README.md)). Approved 2026-12-22.

![Help, about and licences](../../phase-0.5/final-design/S22-help/S22-light-standard.png)

## Layout

Help menu with separate windows for shortcuts, licences and about.

## Behaviour

- F1 opens help, Ctrl+/ the shortcut list.
- Licences show the full text of each component and can be copied or saved.
- Report a problem opens the project's GitHub page in the browser; the app sends nothing itself (working assumption).
- About shows the [logo](../LOGO.md) beside the first lines (2026-12-22; the pictures show an earlier version).
- On macOS, About says ad-hoc signed, not notarized by Apple.

## Notes from building (2026-12-26)

- Privacy opens that section of Settings.
- The help itself (F1) was never drawn in Phase 0.5. The owner chose a window over a panel beside the
  page and a tab of its own on 2026-12-26. Topics and a search field are at the left, what to do at
  the right, and a way to the shortcut list below.
- It begins with the topic of the workspace that is shown. Arrow keys go through the topics.
- Its texts are in `src/locales/en/help.json`. They name commands and keys by their ids, so they always
  say what the app shows, with the keys of the system. A test checks every id.

## Components

Menu, dialog, search field, list row, shortcut key. Rules: [COMPONENTS.md](../COMPONENTS.md).

## Smallest window (960 × 600)

Dialogs scroll inside. Not drawn.

## States and pictures

| Shows | Theme | Window | Files |
|---|---|---|---|
| Main view | Light | 1280 × 720 | [PNG](../../phase-0.5/final-design/S22-help/S22-light-compact.png) · [SVG](../../phase-0.5/final-design/S22-help/S22-light-compact.svg) |
| Main view | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S22-help/S22-light-standard.png) · [SVG](../../phase-0.5/final-design/S22-help/S22-light-standard.svg) |
| Main view | Dark | 1280 × 720 | [PNG](../../phase-0.5/final-design/S22-help/S22-dark-compact.png) · [SVG](../../phase-0.5/final-design/S22-help/S22-dark-compact.svg) |
| Main view | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S22-help/S22-dark-standard.png) · [SVG](../../phase-0.5/final-design/S22-help/S22-dark-standard.svg) |
| Bengali | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S22-help/S22-light-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S22-help/S22-light-standard-bengali.svg) |
| Bengali | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S22-help/S22-dark-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S22-help/S22-dark-standard-bengali.svg) |
| Help menu | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S22-help/S22-light-standard-help-menu.png) · [SVG](../../phase-0.5/final-design/S22-help/S22-light-standard-help-menu.svg) |
| Licences | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S22-help/S22-light-standard-licences.png) · [SVG](../../phase-0.5/final-design/S22-help/S22-light-standard-licences.svg) |
| Shortcuts | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S22-help/S22-light-standard-shortcuts.png) · [SVG](../../phase-0.5/final-design/S22-help/S22-light-standard-shortcuts.svg) |
| About on macOS | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S22-help/S22-light-standard-macos-about.png) · [SVG](../../phase-0.5/final-design/S22-help/S22-light-standard-macos-about.svg) |
