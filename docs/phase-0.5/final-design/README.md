# Ph Reader: final complete design

- **Status:** waiting for the owner's explicit approval. No application code may be written before that.
- **Date:** 2026-12-22
- **What it is:** the 24 chosen screens redrawn with one [design system](../design-system/README.md). 203 frames, each as PNG and SVG. Static pictures only.

## Screens

| ID | Screen | Chosen | Frames |
|---|---|---|---|
| [S01](S01-main-window/README.md) | Main window | A, in the hybrid shell | 11 |
| [S02](S02-first-run/README.md) | First run | 2, one welcome card | 7 |
| [S03](S03-home/README.md) | Home | B | 8 |
| [S04](S04-reader/README.md) | Reader | C | 8 |
| [S05](S05-navigation/README.md) | Navigation | C | 6 |
| [S06](S06-commands/README.md) | Commands | C, with a full menu bar | 9 |
| [S07](S07-comments/README.md) | Comments | 3, review stream | 9 |
| [S08](S08-editing/README.md) | Editing | 1, toolbar and inspector | 7 |
| [S09](S09-pages/README.md) | Organize pages | 1, thumbnail pane | 7 |
| [S10](S10-combine-split/README.md) | Combine and split | 1, dialogs | 9 |
| [S11](S11-search/README.md) | Search | 2, right panel | 7 |
| [S12](S12-ocr/README.md) | Text recognition (OCR) | 1, dialog | 7 |
| [S13](S13-forms/README.md) | Forms | 1, field list on the right | 8 |
| [S14](S14-password/README.md) | Password and protection | 1, dialog | 8 |
| [S15](S15-redaction/README.md) | Redaction | 1, marks list on the right | 7 |
| [S16](S16-signatures/README.md) | Signatures | 3, inspector tab | 7 |
| [S17](S17-properties/README.md) | Document properties | 2, side panel | 8 |
| [S18](S18-export/README.md) | Export and convert | 1, dialogs | 8 |
| [S19](S19-print/README.md) | Print | 1, classic dialog | 7 |
| [S20](S20-settings/README.md) | Settings | 2, page with search | 14 |
| [S21](S21-updates/README.md) | Updates | 1, dialogs | 11 |
| [S22](S22-help/README.md) | Help, about and licences | 1, Help menu and windows | 10 |
| [S23](S23-jobs/README.md) | Jobs | 3, right panel | 10 |
| [S24](S24-problems/README.md) | Problems and recovery | 2, banners first | 10 |

Every screen has light and dark at 1280 × 720 and 1440 × 900, and Bengali in light and dark. Seven screens are also drawn at the smallest window (960 × 600), five in high contrast, S01 and S22 on macOS.

## What changed while joining the screens

- One set of colours, sizes, corners and text sizes. Edges of buttons and fields now reach 3:1; they were 1.4 to 1.6:1.
- Danger is crimson and warnings are yellow, so neither looks like the orange accent.
- An automatic update check never opens a dialog. It adds a mark on Settings and a row in the Help menu.
- A failed job shows in the Jobs panel and as a banner.
- One password dialog, one search field, and progress of text recognition on the right, like other panels.
- Details are in each screen's README.

## Proposals included in this design

Approving the design approves these, unless the owner says otherwise. None of them is an owner decision yet.

| # | Topic | Proposal |
|---|---|---|
| 1 | Accent colour | Burnt orange. [Teal and indigo on the same screen](../design-system/sheets/10-accent-options-light.png) are the other options |
| 2 | Rail | Dark in both themes |
| 3 | Bengali digits | On by default in the Bengali app, with a switch |
| 4 | Navigator (S05) | Keep headings and thumbnails together, on condition that it passes screen-reader testing; otherwise two separate lists |
| 5 | Component library | React Aria Components, see [LIBRARY.md](../design-system/LIBRARY.md) |
| 6 | Combine files | Reached from Organize pages, All tools and the Pages menu, without its own Home button |
| 7 | OCR languages | Extra languages download only when the user asks |
| 8 | Shortcuts | View-only list in 1.0 |
| 9 | Report a problem | Opens the project's GitHub page; the app sends nothing itself |
| 10 | Update check | At most once a day; sends only app version and system type |
| 11 | Mockup generator | Stays outside the repository |

## Not drawn or not proven yet

- Not drawn: windows wider than 1440, 150 % and 200 % display scaling, the smallest window for the other 17 screens (their README gives the rule), loading and damaged-file states, close-tab confirmation, full screen.
- The mockups use Inter in place of the system fonts. Final widths differ slightly.
- Screen-reader behaviour, real contrast themes, Bengali shaping in saved files and what the updater sends can only be tested in Phase 1.
- `[LEGAL NAME TO BE CONFIRMED]` is still needed before the first public release.
- Names, files, dates and versions in the pictures are invented.

## After approval

The approved design is written to `docs/design/` as the project rules require. Only then can Phase 1 start.
