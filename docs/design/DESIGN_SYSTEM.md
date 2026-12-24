# Ph Reader design system

- **Status:** approved by the owner on 2026-12-22 ([decision 0004](../decisions/0004-final-design-approval.md)). The blue accent was approved the same day.
- **Date:** 2026-12-22
- **Also here:** [components](COMPONENTS.md) · [accessibility and keyboard](ACCESSIBILITY.md) · [component library](../decisions/0005-component-library-react-aria.md)

## Specimen sheets

| Sheet | Pictures (each also as SVG) |
|---|---|
| Colour | [dark](../phase-0.5/design-system/sheets/01-colour-dark.png) · [high contrast](../phase-0.5/design-system/sheets/01-colour-hc.png) · [light](../phase-0.5/design-system/sheets/01-colour-light.png) |
| Type | [dark](../phase-0.5/design-system/sheets/02-type-dark.png) · [light](../phase-0.5/design-system/sheets/02-type-light.png) |
| Space, size, windows | [dark](../phase-0.5/design-system/sheets/03-layout-dark.png) · [light](../phase-0.5/design-system/sheets/03-layout-light.png) |
| Icons | [dark](../phase-0.5/design-system/sheets/04-icons-dark.png) · [light](../phase-0.5/design-system/sheets/04-icons-light.png) |
| Buttons and controls | [dark, Bengali](../phase-0.5/design-system/sheets/05-controls-dark-bengali.png) · [dark](../phase-0.5/design-system/sheets/05-controls-dark.png) · [high contrast](../phase-0.5/design-system/sheets/05-controls-hc.png) · [light, Bengali](../phase-0.5/design-system/sheets/05-controls-light-bengali.png) · [light](../phase-0.5/design-system/sheets/05-controls-light.png) |
| Forms | [dark, Bengali](../phase-0.5/design-system/sheets/06-forms-dark-bengali.png) · [dark](../phase-0.5/design-system/sheets/06-forms-dark.png) · [high contrast](../phase-0.5/design-system/sheets/06-forms-hc.png) · [light, Bengali](../phase-0.5/design-system/sheets/06-forms-light-bengali.png) · [light](../phase-0.5/design-system/sheets/06-forms-light.png) |
| Dialogs, menus, messages | [dark, Bengali](../phase-0.5/design-system/sheets/07-messages-dark-bengali.png) · [dark](../phase-0.5/design-system/sheets/07-messages-dark.png) · [high contrast](../phase-0.5/design-system/sheets/07-messages-hc.png) · [light, Bengali](../phase-0.5/design-system/sheets/07-messages-light-bengali.png) · [light](../phase-0.5/design-system/sheets/07-messages-light.png) |
| Tabs, rail, toolbar, panels | [dark](../phase-0.5/design-system/sheets/08-shell-dark.png) · [light](../phase-0.5/design-system/sheets/08-shell-light.png) |
| PDF page | [dark](../phase-0.5/design-system/sheets/09-page-dark.png) · [light](../phase-0.5/design-system/sheets/09-page-light.png) |
| Accent options | [light](../phase-0.5/design-system/sheets/10-accent-options-light.png) |

## Principles

1. The document comes first. The app's colour appears on the one main action, on focus and on what is selected.
2. Left is for getting around, right is for one panel about the document.
3. The original file is never overwritten without being asked. Results are new files.
4. Say what happened, whether the file is safe, and what to do now.
5. 1.0 is in English ([0007](../decisions/0007-english-first-1-0.md)). Every part is designed so that Bengali fits later.

## Colour

Screens use the names, never raw values. The PDF page stays white in every theme.

| Name | Light | Dark | High contrast |
|---|---|---|---|
| `surface/chrome` | `#F3F4F6` | `#16191D` | `#000000` |
| `surface/raised` | `#FFFFFF` | `#1C2025` | `#000000` |
| `surface/panel` | `#FFFFFF` | `#1B1F24` | `#000000` |
| `surface/canvas` | `#D9DCE1` | `#0E1013` | `#000000` |
| `surface/hover` | `#E9EBEE` | `#262B32` | `#1A1A1A` |
| `surface/rail` | `#1E2227` | `#0B0D10` | `#000000` |
| `surface/strip` | `#E9EBEE` | `#101317` | `#000000` |
| `text/primary` | `#111418` | `#F1F3F5` | `#FFFFFF` |
| `text/secondary` | `#4A525D` | `#A3ACB7` | `#FFFFFF` |
| `text/tertiary` | `#5F6772` | `#8A939E` | `#D9D9D9` |
| `text/on-rail` | `#C3CAD3` | `#A3ACB7` | `#FFFFFF` |
| `text/on-accent` | `#FFFFFF` | `#0A1B33` | `#000000` |
| `text/on-danger` | `#FFFFFF` | `#2A0610` | `#000000` |
| `accent/base` | `#1557B0` | `#7DB3FF` | `#1AEBFF` |
| `accent/soft` | `#E3EEFC` | `#1A2F4F` | `#003A40` |
| `accent/on-rail` | `#7DB3FF` | `#7DB3FF` | `#1AEBFF` |
| `accent/on-page` | `#1557B0` | `#1557B0` | `#0050C8` |
| `line/control` | `#7C8591` | `#6C7683` | `#FFFFFF` |
| `line/divider` | `#C6CBD2` | `#323840` | `#FFFFFF` |
| `danger/base` | `#B0123F` | `#FF8FA8` | `#FF7B7B` |
| `warning/base` | `#755C00` | `#F2D04B` | `#FFFF00` |
| `success/base` | `#1E7A3E` | `#6FD38F` | `#3FF23F` |
| `info/base` | `#4A5A6E` | `#B3C0CF` | `#9C9CFF` |
| `danger/soft` | `#FDEBF0` | `#401824` | `#000000` |
| `warning/soft` | `#FFF6D1` | `#352E10` | `#000000` |
| `page/paper` | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` |
| `success/soft` | `#E5F5EA` | `#173223` | `#000000` |
| `info/soft` | `#EDF0F4` | `#262D36` | `#000000` |
| `page/selection` | `#9CC3FF` | `#9CC3FF` | `#9CC3FF` |
| `page/highlight` | `#FFE36E` | `#FFE36E` | `#FFE36E` |
| `page/redaction-mark` | `#D92D20` | `#D92D20` | `#D92D20` |

- `line/divider` is decorative. Anything a user must find uses `line/control`.
- The title bar and the menu bar have the colours of the rail in every theme (`surface/rail`, `text/on-rail`, `accent/on-rail`). The owner asked for this on 2026-12-22, after the first test build; the pictures of the screens still show the earlier light bar.
- On the dark rail use `accent/on-rail`; on the PDF page use `accent/on-page`.
- Information messages are grey, so they do not look like something to press.
- People in comments have one of five colours behind their initials, `--person-1` to `--person-5` in `tokens.css`. White letters on them have at least 4.5 : 1. The name is always beside them.
- Colour never carries meaning alone. It comes with an icon, words or an outline.
- With a Windows contrast theme the app uses the system's own colours. The high-contrast column is the example drawn in the mockups.

### Contrast, calculated

159 pairs, all pass WCAG 2.2 AA. Unavailable controls and decorative dividers are exempt from the rule.

| On top | Behind | Needed | Light | Dark | High contrast |
|---|---|---|---|---|---|
| `text/primary` | `surface/raised` | 4.5:1 | 18.5 | 14.7 | 21.0 |
| `text/primary` | `surface/panel` | 4.5:1 | 18.5 | 14.9 | 21.0 |
| `text/primary` | `surface/chrome` | 4.5:1 | 16.8 | 15.9 | 21.0 |
| `text/secondary` | `surface/raised` | 4.5:1 | 7.9 | 7.1 | 21.0 |
| `text/secondary` | `surface/panel` | 4.5:1 | 7.9 | 7.2 | 21.0 |
| `text/secondary` | `surface/chrome` | 4.5:1 | 7.2 | 7.7 | 21.0 |
| `text/tertiary` | `surface/raised` | 4.5:1 | 5.7 | 5.3 | 14.9 |
| `text/tertiary` | `surface/panel` | 4.5:1 | 5.7 | 5.3 | 14.9 |
| `text/tertiary` | `surface/chrome` | 4.5:1 | 5.2 | 5.7 | 14.9 |
| `accent/base` | `surface/raised` | 4.5:1 | 6.9 | 7.6 | 14.4 |
| `accent/base` | `surface/panel` | 4.5:1 | 6.9 | 7.7 | 14.4 |
| `accent/base` | `surface/chrome` | 4.5:1 | 6.3 | 8.2 | 14.4 |
| `danger/base` | `surface/raised` | 4.5:1 | 7.0 | 7.6 | 8.4 |
| `danger/base` | `surface/panel` | 4.5:1 | 7.0 | 7.7 | 8.4 |
| `danger/base` | `surface/chrome` | 4.5:1 | 6.4 | 8.2 | 8.4 |
| `warning/base` | `surface/raised` | 4.5:1 | 6.4 | 10.8 | 19.6 |
| `warning/base` | `surface/panel` | 4.5:1 | 6.4 | 11.0 | 19.6 |
| `warning/base` | `surface/chrome` | 4.5:1 | 5.8 | 11.7 | 19.6 |
| `success/base` | `surface/raised` | 4.5:1 | 5.4 | 8.9 | 14.0 |
| `success/base` | `surface/panel` | 4.5:1 | 5.4 | 9.0 | 14.0 |
| `success/base` | `surface/chrome` | 4.5:1 | 4.9 | 9.6 | 14.0 |
| `info/base` | `surface/raised` | 4.5:1 | 7.0 | 8.9 | 8.6 |
| `info/base` | `surface/panel` | 4.5:1 | 7.0 | 9.0 | 8.6 |
| `info/base` | `surface/chrome` | 4.5:1 | 6.4 | 9.5 | 8.6 |
| `text/primary` | `surface/canvas` | 4.5:1 | 13.4 | 17.1 | 21.0 |
| `text/primary` | `surface/hover` | 4.5:1 | 15.5 | 12.8 | 17.4 |
| `text/secondary` | `surface/hover` | 4.5:1 | 6.6 | 6.2 | 17.4 |
| `text/primary` | `accent/soft` | 4.5:1 | 15.7 | 12.1 | 12.5 |
| `text/on-accent` | `accent/base` | 4.5:1 | 6.9 | 8.0 | 14.4 |
| `text/on-danger` | `danger/base` | 4.5:1 | 7.0 | 8.6 | 8.4 |
| `text/on-rail` | `surface/rail` | 4.5:1 | 9.7 | 8.5 | 21.0 |
| `text/primary` | `surface/strip` | 4.5:1 | 15.5 | 16.7 | 21.0 |
| `text/secondary` | `surface/strip` | 4.5:1 | 6.6 | 8.1 | 21.0 |
| `accent/base` | `surface/strip` | 4.5:1 | 5.8 | 8.7 | 14.4 |
| `text/primary` | `warning/soft` | 4.5:1 | 17.0 | 12.2 | 21.0 |
| `text/primary` | `danger/soft` | 4.5:1 | 16.1 | 13.7 | 21.0 |
| `text/primary` | `success/soft` | 4.5:1 | 16.3 | 12.4 | 21.0 |
| `text/primary` | `info/soft` | 4.5:1 | 16.2 | 12.5 | 21.0 |
| `warning/base` | `warning/soft` | 4.5:1 | 5.9 | 9.0 | 19.6 |
| `danger/base` | `danger/soft` | 4.5:1 | 6.1 | 7.1 | 8.4 |
| `success/base` | `success/soft` | 4.5:1 | 4.8 | 7.5 | 14.0 |
| `info/base` | `info/soft` | 4.5:1 | 6.2 | 7.5 | 8.6 |
| `accent/base` | `accent/soft` | 4.5:1 | 5.9 | 6.2 | 8.6 |
| `line/control` | `surface/raised` | 3:1 | 3.7 | 3.6 | 21.0 |
| `line/control` | `surface/panel` | 3:1 | 3.7 | 3.6 | 21.0 |
| `line/control` | `surface/chrome` | 3:1 | 3.4 | 3.8 | 21.0 |
| `accent/base` | `surface/raised` | 3:1 | 6.9 | 7.6 | 14.4 |
| `accent/base` | `surface/panel` | 3:1 | 6.9 | 7.7 | 14.4 |
| `accent/base` | `surface/chrome` | 3:1 | 6.3 | 8.2 | 14.4 |
| `accent/base` | `surface/canvas` | 3:1 | 5.1 | 8.9 | 14.4 |
| `accent/base` | `accent/soft` | 3:1 | 5.9 | 6.2 | 8.6 |
| `accent/on-rail` | `surface/rail` | 3:1 | 7.4 | 9.0 | 14.4 |
| `accent/on-page` | `page/paper` | 3:1 | 6.9 | 6.9 | 7.0 |

## Type

Latin text uses the system fonts (Segoe UI Variable, SF Pro). Noto Sans Bengali (SIL Open Font License) is bundled when the Bengali interface is added, after 1.0.

| Role | Size / weight | Line, Latin | Line, Bengali | Used for |
|---|---|---|---|---|
| Display | 24 / 700 | 32 px | 38 px | Welcome title on Home |
| Title L | 20 / 700 | 28 px | 34 px | Page titles, Settings |
| Title M | 16 / 700 | 24 px | 28 px | Dialog titles |
| Title S | 14 / 700 | 20 px | 24 px | Toolbar and panel names |
| Body | 13 / 400 | 18 px | 22 px | Menus, buttons, fields, lists |
| Body strong | 13 / 600 | 18 px | 22 px | Selected and primary |
| Small | 12 / 400 | 16 px | 20 px | Help text, times, counts |
| Caption | 11 / 400 | 14 px | 18 px | Rail names, shortcut keys |
| Badge | 10 / 700 | 12 px | 14 px | Count on Jobs only |

Bengali keeps the same size with about 25 % more line height. Labels may be 30 % longer, so controls grow and text is not cut. File formats, keys and licence names stay in Latin letters.

## Space, size, corners

- Gaps: 4, 8, 12, 16, 24, 32, 40 px.
- Corners: 3 keys and checkboxes, 6 buttons and fields, 8 notifications, 10 dialogs and cards.
- Control heights: 24 chips, 28 toolbar (32 in Read), 32 dialogs, 38 main action on Home. No target is smaller than 24 × 24 px.
- Window parts: title bar 32, menu bar 28 with 10 free below it, tabs 40, toolbar 48, icons on the left 44 wide, navigator 256, list of tools 216 wide (52 with icons only).
- Compact spacing in Settings takes 4 px off rows.

| Window | Rule |
|---|---|
| Smallest, 960 × 600 | List of tools with icons only, command search as an icon, side panels closed at first |
| Compact, 1280 × 720 | List of tools with names in Read, navigator closed at first, right panel as a 40 px strip or 260 to 340 px |
| Standard, 1440 × 900 | Navigator open, right panel 300 to 400 px |
| Wider | Extra width goes to the page area |

## Logo

An open book on a dark blue tile. Files and rules: [LOGO.md](LOGO.md).

## Icons

Lucide (ISC licence) is the base: 24-unit grid, one line width. Icons for redaction, text recognition and page insertion are drawn for Ph Reader. 18 px in the toolbar of the document, 16 px in other toolbars and menus, 20 px in the rail. The mockup icons are close drawings, not the final files.

## Motion

Menus and tooltips 100 ms, panels and dialogs 160 ms, nothing longer than 200 ms. With Reduce motion on, or when the system asks for it, everything appears at once. Progress is always also written as text.

## Words

- Buttons say what will happen: Save copy, Export 7 images. Never just OK.
- "…" at the end means the app will ask something first.
- Errors do not blame. They name the file and the next step.
- Never promise more than is true: overlay is not redaction, a visual signature is not a digital signature, permissions are requests, macOS builds are not notarized.
