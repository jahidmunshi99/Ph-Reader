# Ph Reader: final complete design

- **Status:** approved by the owner on 2026-12-22 ([decision 0004](../../decisions/0004-final-design-approval.md)). The written specification is in [`docs/design/`](../../design/README.md).
- **Date:** 2026-12-22
- **What it is:** the 24 chosen screens redrawn with one [design system](../design-system/README.md). 203 frames, each as PNG and SVG. Static pictures only.

## Screens

| ID | Screen | Chosen | Frames |
|---|---|---|---|
| [S01](../../design/SCREENS/S01-main-window.md) | Main window | A, in the hybrid shell | 11 |
| [S02](../../design/SCREENS/S02-first-run.md) | First run | 2, one welcome card | 7 |
| [S03](../../design/SCREENS/S03-home.md) | Home | B | 8 |
| [S04](../../design/SCREENS/S04-reader.md) | Reader | C | 8 |
| [S05](../../design/SCREENS/S05-navigation.md) | Navigation | C | 6 |
| [S06](../../design/SCREENS/S06-commands.md) | Commands | C, with a full menu bar | 9 |
| [S07](../../design/SCREENS/S07-comments.md) | Comments | 3, review stream | 9 |
| [S08](../../design/SCREENS/S08-editing.md) | Editing | 1, toolbar and inspector | 7 |
| [S09](../../design/SCREENS/S09-pages.md) | Organize pages | 1, thumbnail pane | 7 |
| [S10](../../design/SCREENS/S10-combine-split.md) | Combine and split | 1, dialogs | 9 |
| [S11](../../design/SCREENS/S11-search.md) | Search | 2, right panel | 7 |
| [S12](../../design/SCREENS/S12-ocr.md) | Text recognition (OCR) | 1, dialog | 7 |
| [S13](../../design/SCREENS/S13-forms.md) | Forms | 1, field list on the right | 8 |
| [S14](../../design/SCREENS/S14-password.md) | Password and protection | 1, dialog | 8 |
| [S15](../../design/SCREENS/S15-redaction.md) | Redaction | 1, marks list on the right | 7 |
| [S16](../../design/SCREENS/S16-signatures.md) | Signatures | 3, inspector tab | 7 |
| [S17](../../design/SCREENS/S17-properties.md) | Document properties | 2, side panel | 8 |
| [S18](../../design/SCREENS/S18-export.md) | Export and convert | 1, dialogs | 8 |
| [S19](../../design/SCREENS/S19-print.md) | Print | 1, classic dialog | 7 |
| [S20](../../design/SCREENS/S20-settings.md) | Settings | 2, page with search | 14 |
| [S21](../../design/SCREENS/S21-updates.md) | Updates | 1, dialogs | 11 |
| [S22](../../design/SCREENS/S22-help.md) | Help, about and licences | 1, Help menu and windows | 10 |
| [S23](../../design/SCREENS/S23-jobs.md) | Jobs | 3, right panel | 10 |
| [S24](../../design/SCREENS/S24-problems.md) | Problems and recovery | 2, banners first | 10 |

Every screen has light and dark at 1280 × 720 and 1440 × 900, and Bengali in light and dark. Seven screens are also drawn at the smallest window (960 × 600), five in high contrast, S01 and S22 on macOS.

## What changed while joining the screens

- One set of colours, sizes, corners and text sizes. Edges of buttons and fields now reach 3:1; they were 1.4 to 1.6:1.
- Danger is crimson and warnings are yellow, so neither looks like the accent.
- An automatic update check never opens a dialog. It adds a mark on Settings and a row in the Help menu.
- A failed job shows in the Jobs panel and as a banner.
- One password dialog, one search field, and progress of text recognition on the right, like other panels.
- Details are in each screen's specification.

## Decided together with this design

These were proposals and were approved with the design.

| # | Topic | Decision |
|---|---|---|
| 1 | Accent colour | Professional blue with neutral greys, at the owner's request (it was burnt orange). [Teal and indigo on the same screens](../design-system/sheets/10-accent-options-light.png) are the other options |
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

- Not drawn: windows wider than 1440, 150 % and 200 % display scaling, the smallest window for the other 17 screens (their specification gives the rule), loading and damaged-file states, close-tab confirmation, full screen.
- The mockups use Inter in place of the system fonts. Final widths differ slightly.
- Screen-reader behaviour, real contrast themes, Bengali shaping in saved files and what the updater sends can only be tested in Phase 1.
- `[LEGAL NAME TO BE CONFIRMED]` is still needed before the first public release.
- Names, files, dates and versions in the pictures are invented.
