# S05 Navigation

Chosen by the owner: **C** ([alternatives](../../phase-0.5/mockups/batch-1/S05-navigation-sidebar/README.md)). Approved 2026-12-22.

![Navigation](../../phase-0.5/final-design/S05-navigation/S05-light-standard.png)

## Layout

Left navigator: a tree of headings with page thumbnails inside, and a filter. Attachments and layers open in its place.

## Behaviour

- Left and Right collapse and expand, Up and Down move, Enter goes to the page.
- Files without headings show a plain list of thumbnails.
- Attachments never open by themselves; they are saved first.

## Notes from building (2026-12-23)

- The panel beside the navigator has only attachments and layers. The sizes of attachments are shown since 2026-12-26, in documents up to 50 MB, because PDF.js has to read a file to measure it.
- 2026-12-24, by the owner: icons on the left open the navigator or the attachments, and a strip hides all of it ([pictures](../changes/2026-12-24-side-panels/README.md)).

## Components

Navigator, thumbnail, search field, side panel. Rules: [COMPONENTS.md](../COMPONENTS.md).

## Smallest window (960 × 600)

The navigator opens over the page and closes after a jump. Not drawn.

## States and pictures

| Shows | Theme | Window | Files |
|---|---|---|---|
| Main view | Light | 1280 × 720 | [PNG](../../phase-0.5/final-design/S05-navigation/S05-light-compact.png) · [SVG](../../phase-0.5/final-design/S05-navigation/S05-light-compact.svg) |
| Main view | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S05-navigation/S05-light-standard.png) · [SVG](../../phase-0.5/final-design/S05-navigation/S05-light-standard.svg) |
| Main view | Dark | 1280 × 720 | [PNG](../../phase-0.5/final-design/S05-navigation/S05-dark-compact.png) · [SVG](../../phase-0.5/final-design/S05-navigation/S05-dark-compact.svg) |
| Main view | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S05-navigation/S05-dark-standard.png) · [SVG](../../phase-0.5/final-design/S05-navigation/S05-dark-standard.svg) |
| Bengali | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S05-navigation/S05-light-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S05-navigation/S05-light-standard-bengali.svg) |
| Bengali | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S05-navigation/S05-dark-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S05-navigation/S05-dark-standard-bengali.svg) |
