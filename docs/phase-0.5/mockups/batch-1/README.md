# Phase 0.5 — Batch 1 mockups (S01, S03, S04, S05, S06)

- **Status:** for owner review. **Not an approved design** and not permission to start development. Batch 2 starts only after the owner reviews this batch and explicitly authorises it.
- **Date:** 2026-12-21
- **Follows:** [`../../UI_UX_DESIGN_PLAN.md`](../../UI_UX_DESIGN_PLAN.md) (directions A, B and C, and per-screen alternatives) and [`../../SCREEN_INVENTORY.md`](../../SCREEN_INVENTORY.md).
- **Format:** static PNG and SVG only. No JavaScript, no React, no HTML prototype, no application code, no packages added to the project.

## What is in this batch

| Screen | Alternatives | Core frames | Extra frames |
|---|---|---|---|
| S01 Main window and shell | A, B, C | 12 | 6 macOS (light and dark, Standard) |
| S03 Home / welcome | A, B, C | 12 | 3 Bengali, 3 first-run state |
| S04 PDF reader | A, B, C | 12 | 3 Bengali, 3 password-required state |
| S05 Navigation sidebar | A, B, C | 12 | — |
| S06 Command system | A, B, C | 12 | 6 second command surface (File menu / Tools hub / scoped palette) |
| **Total** | | **60** | **24** → **84 PNG + 84 SVG** |

Core frames: 3 alternatives × light and dark × Compact (1280 × 720) and Standard (1440 × 900), with Windows 11 window chrome. macOS frames are 1440 × 924: the 900 px window plus the 24 px macOS menu bar above it.

Each screen folder has a README with the layout and interaction concept, component and navigation hierarchy, states, platform notes and accessibility notes for A, B and C:
[S01](S01-main-window-shell/README.md) · [S03](S03-home-welcome/README.md) · [S04](S04-pdf-reader/README.md) · [S05](S05-navigation-sidebar/README.md) · [S06](S06-toolbar-command-system/README.md)

### Folder and file naming

```
batch-1/<screen>/<direction>/<screen>-<A|B|C>-<light|dark>-<compact|standard>[-variant].png|.svg
```
Variants: `macos`, `bengali`, `state-first-run`, `state-password`, `file-menu`, `tools-hub`, `command-palette`.

### How to read the mockups

- **Magenta numbered labels** (S01 only, plus explanatory notes in a few S06 frames) are review annotations. They are not part of the interface.
- Sample content is invented: a 48-page "Annual Water Quality Report 2026" and generic file names. Any resemblance to real documents or people is accidental.
- The **Ph Reader mark** (a rounded square with a page and "ph") and the **accent colour of each direction** are placeholders that show each direction's character. The real identity is decided with the design system (Batch 5).
- **Fonts:** Inter stands in for the OS UI fonts (Segoe UI Variable on Windows, SF Pro on macOS), which are not redistributable. Bengali uses **Noto Sans Bengali** (SIL OFL). SVGs reference fonts by name and do not embed them, so on a computer without Inter or Noto Sans Bengali they render with a fallback font. The PNGs are the reference rendering.
- **Icons** are simple line icons drawn for these mockups in a Lucide-like style (Lucide is the proposed library, under ISC). They are not Adobe or OS icons.
- The PDF page stays white in dark themes. Page colour is a separate view setting (S04).

## Workflow organisation (applied after owner review, 2026-12-21)

At the owner's request, Acrobat's *organisation* of commands (not its look) was mapped to Ph Reader in [`../../research/ACROBAT_WORKFLOW_MAP.md`](../../research/ACROBAT_WORKFLOW_MAP.md). The owner approved these four changes, which are now in the mockups:

1. **One task vocabulary and order** in every direction: Comment · Edit · Organize pages · Fill forms · Protect · Recognise text · Convert. These are A's ribbon tabs (short names), B's Tools hub groups and Home strip, and C's workspaces. A's Home quick actions use the same names.
2. **☰ Menu in C** at the left of the tab row, with the same contents as A's File menu (B already had one).
3. **Quick tools strip in B** at the left edge of the canvas: Highlight, Comment, Draw, Add text, ⋯ customise.
4. **Navigation stays on the left** in all directions (no change).

## How A, B and C differ

| | **A — Ribbon Workspace** | **B — Tool Hub + Contextual Toolbar** | **C — Workspace Rail + Inspectors** |
|---|---|---|---|
| Organised by | Command category (ribbon tabs) | Task (tools you enter and leave) | Stage of work (workspaces) |
| Chrome above the page | 188 px (Standard) / 158 px (Compact) | 48 px reading, 96 px inside a tool | 84 px plus a 68 px rail on the left |
| How commands are found | Everything visible on the ribbon; KeyTips; File menu; context menus | Tools hub, command palette (Ctrl/⌘+K), contextual toolbar | Workspace toolbar (customisable), floating selection toolbar, scoped palette |
| Side panels | Pane tabs + one navigation pane; Properties inspector | One drawer (Pages \| Outline \| Files), overlay on small windows; tool panel only inside a tool | Workspace-specific left panel; inspector (Document \| Page \| Selection) |
| Status | Status bar | Floating page controls | Rail footer (jobs, settings) and the page box in the toolbar |
| Home | Start page with detail table | Dashboard of cards with thumbnails | Library workspace with filters and a preview inspector |
| Reader | View ribbon tab | Chrome-light with a View options popover | Focus column, progress line, quick jump |
| Visual character | Neutral, crisp, small radii (3 px), teal placeholder accent | Soft, spacious, large radii (10–18 px), elevation, indigo placeholder accent | Pro-tool, dark rail in both themes, medium radii (6 px), burnt-orange placeholder accent |
| Best for | Office users; discoverability | Casual and focused reading; small windows | Frequent, expert, multi-step work |
| Main risk | Crowded and tall; commands can overwhelm | One extra step; users must understand modes | Most layouts to design and maintain; floating UI needs care |

Each direction keeps one consistent language across all five screens, so a direction can be chosen as a whole. Alternatives can also be mixed per screen, as the design plan allows.

## Platform considerations (all directions)

- **Windows 11:** custom title bar with standard caption buttons, Ctrl shortcuts, Alt access keys (KeyTips in A), drive-letter paths.
- **macOS:** traffic lights, native menu bar with every command, ⌘/⇧/⌥ shortcuts, home-relative paths. In A the File tab is removed on macOS. In B and C the traffic lights share the top bar. Gatekeeper and signing messages belong to S21 and S22, not this batch.

## Localization

Bengali frames (S03 and S04, all directions) use Bengali UI strings, Bengali digits, and a Bengali document in S04. Layouts keep their structure with longer labels. English and Bengali can be mixed in one view (file names stay in their own script).

## Accessibility (WCAG 2.2 AA) summary

- Landmarks and **F6 region cycling** are defined for each shell (S01 README).
- Every command is reachable by keyboard, and **disabled commands explain why** (shown in S06 for each direction and on the S03-A ribbon).
- Floating UI (B page controls, C selection toolbar) has a keyboard route and a persistent equivalent, and never fades while focused or under reduced motion.
- **Focus** is a 2 px accent ring with an offset (shown on the page box, password field and selection toolbar).
- Target sizes are at least 24 × 24 px. Toolbar targets are 28–32 px.

<a id="contrast-check"></a>
### Contrast check (WCAG 2.2 AA: 4.5:1 for text, 3:1 for UI parts)

Calculated from the colour tokens used in the mockups:

| Pair | A light | A dark | B light | B dark | C light | C dark |
|---|---|---|---|---|---|---|
| Body text on surface | 16.6 | 12.1 | 17.0 | 13.3 | 18.5 | 14.7 |
| Secondary text on surface | 6.8 | 6.8 | 6.8 | 6.8 | 7.9 | 7.1 |
| Tertiary text on surface | 4.8 | 4.8 | 5.0 | 4.9 | 5.7 | 5.3 |
| Accent text on surface | 6.1 | 7.0 | 6.7 | 6.6 | 5.7 | 7.8 |
| Text on accent button | 6.1 | 8.1 | 6.7 | 7.6 | 5.7 | 8.9 |
| Accent text on selected background | 5.3 | 5.6 | 5.6 | 5.4 | 4.8 | 6.8 |
| Rail label on rail | 5.9 | 7.8 | 6.5 | 7.5 | 9.7 | 8.5 |
| Warning text on warning background | 5.0 | 7.4 | 5.0 | 7.4 | 5.0 | 7.4 |
| Error text on surface | 6.6 | 6.4 | 6.6 | 7.0 | 6.6 | 7.2 |
| Focus ring vs canvas (3:1 needed) | 4.7 | 8.8 | 5.8 | 7.8 | 4.1 | 9.1 |
All text pairs pass 4.5:1. **Known gap:** the thin dividers and input-field borders are 1.3–1.6:1. Decorative dividers are exempt, but **input-field boundaries need a stronger border token (≥ 3:1)**. That token will be added in the design system (Batch 5) and applied to every direction.

## Not in this batch (planned later, per the design plan)

- Minimum (960 × 600) and Large (2560 × 1440) window sizes, and 150 %/200 % display scaling (Batch 6 final design).
- High-contrast frames for S01 and S04 (see open question 5).
- Detailed loading, damaged-file and unsupported-content states for S04 (with S24 in Batch 4).

## Open design questions for the owner

1. **Accent colours and app mark.** Teal (A), indigo (B) and burnt orange (C) are placeholders that show each direction's character. Should the final identity use one of these, or should it be chosen separately in Batch 5?
2. **Dark rail in light theme (C).** The rail stays dark in both themes to give C its strong identity. Keep it, or follow the theme?
3. **Bengali digits.** The Bengali frames show Bengali digits (৩ / ৪৮) by default. Should Bengali digits be the default for the Bengali UI, with an option for Latin digits?
4. **App menu on Windows in B.** B has a small app menu (≡) because Windows has no menu bar. Keep it, or rely only on Tools, ⋯ and the palette?
5. **High-contrast frames.** The design plan asks for high-contrast frames of S01, S04 and S07 in each direction. Produce S01 and S04 now as a Batch 1 addendum, or together with S07 in Batch 2?
6. **Combined navigator (C, S05).** The tree with inline thumbnails is the most complex pattern for screen readers. Is it acceptable to keep it, on the condition that it passes screen-reader testing before final approval?
7. **Mockup generator.** These files were produced with a small Python script that writes the SVGs, and the PNGs were rendered from those SVGs with headless Chromium. The script is not in this repository. It is kept with the project files so the batch can be regenerated. Should it be added under `docs/phase-0.5/mockups/tools/`, or stay out of the repository?

## Files index

### S01 — Main application window and shell

Notes: [S01 README](S01-main-window-shell/README.md)

| Alt. | Theme | Window size | Platform | Language | Variant | Files |
|---|---|---|---|---|---|---|
| A | Dark | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S01-main-window-shell/A-ribbon-workspace/S01-A-dark-compact.png) · [SVG](../../../../../../../tmp/mock/S01-main-window-shell/A-ribbon-workspace/S01-A-dark-compact.svg) |
| A | Dark | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S01-main-window-shell/A-ribbon-workspace/S01-A-dark-standard.png) · [SVG](../../../../../../../tmp/mock/S01-main-window-shell/A-ribbon-workspace/S01-A-dark-standard.svg) |
| A | Light | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S01-main-window-shell/A-ribbon-workspace/S01-A-light-compact.png) · [SVG](../../../../../../../tmp/mock/S01-main-window-shell/A-ribbon-workspace/S01-A-light-compact.svg) |
| A | Light | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S01-main-window-shell/A-ribbon-workspace/S01-A-light-standard.png) · [SVG](../../../../../../../tmp/mock/S01-main-window-shell/A-ribbon-workspace/S01-A-light-standard.svg) |
| A | Dark | Standard 1440 × 900 | macOS | English | macOS window | [PNG](../../../../../../../tmp/mock/S01-main-window-shell/A-ribbon-workspace/S01-A-dark-standard-macos.png) · [SVG](../../../../../../../tmp/mock/S01-main-window-shell/A-ribbon-workspace/S01-A-dark-standard-macos.svg) |
| A | Light | Standard 1440 × 900 | macOS | English | macOS window | [PNG](../../../../../../../tmp/mock/S01-main-window-shell/A-ribbon-workspace/S01-A-light-standard-macos.png) · [SVG](../../../../../../../tmp/mock/S01-main-window-shell/A-ribbon-workspace/S01-A-light-standard-macos.svg) |
| B | Dark | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S01-main-window-shell/B-tool-hub/S01-B-dark-compact.png) · [SVG](../../../../../../../tmp/mock/S01-main-window-shell/B-tool-hub/S01-B-dark-compact.svg) |
| B | Dark | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S01-main-window-shell/B-tool-hub/S01-B-dark-standard.png) · [SVG](../../../../../../../tmp/mock/S01-main-window-shell/B-tool-hub/S01-B-dark-standard.svg) |
| B | Light | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S01-main-window-shell/B-tool-hub/S01-B-light-compact.png) · [SVG](../../../../../../../tmp/mock/S01-main-window-shell/B-tool-hub/S01-B-light-compact.svg) |
| B | Light | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S01-main-window-shell/B-tool-hub/S01-B-light-standard.png) · [SVG](../../../../../../../tmp/mock/S01-main-window-shell/B-tool-hub/S01-B-light-standard.svg) |
| B | Dark | Standard 1440 × 900 | macOS | English | macOS window | [PNG](../../../../../../../tmp/mock/S01-main-window-shell/B-tool-hub/S01-B-dark-standard-macos.png) · [SVG](../../../../../../../tmp/mock/S01-main-window-shell/B-tool-hub/S01-B-dark-standard-macos.svg) |
| B | Light | Standard 1440 × 900 | macOS | English | macOS window | [PNG](../../../../../../../tmp/mock/S01-main-window-shell/B-tool-hub/S01-B-light-standard-macos.png) · [SVG](../../../../../../../tmp/mock/S01-main-window-shell/B-tool-hub/S01-B-light-standard-macos.svg) |
| C | Dark | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S01-main-window-shell/C-workspace-rail/S01-C-dark-compact.png) · [SVG](../../../../../../../tmp/mock/S01-main-window-shell/C-workspace-rail/S01-C-dark-compact.svg) |
| C | Dark | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S01-main-window-shell/C-workspace-rail/S01-C-dark-standard.png) · [SVG](../../../../../../../tmp/mock/S01-main-window-shell/C-workspace-rail/S01-C-dark-standard.svg) |
| C | Light | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S01-main-window-shell/C-workspace-rail/S01-C-light-compact.png) · [SVG](../../../../../../../tmp/mock/S01-main-window-shell/C-workspace-rail/S01-C-light-compact.svg) |
| C | Light | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S01-main-window-shell/C-workspace-rail/S01-C-light-standard.png) · [SVG](../../../../../../../tmp/mock/S01-main-window-shell/C-workspace-rail/S01-C-light-standard.svg) |
| C | Dark | Standard 1440 × 900 | macOS | English | macOS window | [PNG](../../../../../../../tmp/mock/S01-main-window-shell/C-workspace-rail/S01-C-dark-standard-macos.png) · [SVG](../../../../../../../tmp/mock/S01-main-window-shell/C-workspace-rail/S01-C-dark-standard-macos.svg) |
| C | Light | Standard 1440 × 900 | macOS | English | macOS window | [PNG](../../../../../../../tmp/mock/S01-main-window-shell/C-workspace-rail/S01-C-light-standard-macos.png) · [SVG](../../../../../../../tmp/mock/S01-main-window-shell/C-workspace-rail/S01-C-light-standard-macos.svg) |

### S03 — Home / welcome

Notes: [S03 README](S03-home-welcome/README.md)

| Alt. | Theme | Window size | Platform | Language | Variant | Files |
|---|---|---|---|---|---|---|
| A | Dark | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S03-home-welcome/A-ribbon-workspace/S03-A-dark-compact.png) · [SVG](../../../../../../../tmp/mock/S03-home-welcome/A-ribbon-workspace/S03-A-dark-compact.svg) |
| A | Dark | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S03-home-welcome/A-ribbon-workspace/S03-A-dark-standard.png) · [SVG](../../../../../../../tmp/mock/S03-home-welcome/A-ribbon-workspace/S03-A-dark-standard.svg) |
| A | Light | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S03-home-welcome/A-ribbon-workspace/S03-A-light-compact.png) · [SVG](../../../../../../../tmp/mock/S03-home-welcome/A-ribbon-workspace/S03-A-light-compact.svg) |
| A | Light | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S03-home-welcome/A-ribbon-workspace/S03-A-light-standard.png) · [SVG](../../../../../../../tmp/mock/S03-home-welcome/A-ribbon-workspace/S03-A-light-standard.svg) |
| A | Light | Standard 1440 × 900 | Windows 11 | বাংলা | Bengali UI and document | [PNG](../../../../../../../tmp/mock/S03-home-welcome/A-ribbon-workspace/S03-A-light-standard-bengali.png) · [SVG](../../../../../../../tmp/mock/S03-home-welcome/A-ribbon-workspace/S03-A-light-standard-bengali.svg) |
| A | Light | Compact 1280 × 720 | Windows 11 | English | State: first run / empty | [PNG](../../../../../../../tmp/mock/S03-home-welcome/A-ribbon-workspace/S03-A-light-compact-state-first-run.png) · [SVG](../../../../../../../tmp/mock/S03-home-welcome/A-ribbon-workspace/S03-A-light-compact-state-first-run.svg) |
| B | Dark | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S03-home-welcome/B-tool-hub/S03-B-dark-compact.png) · [SVG](../../../../../../../tmp/mock/S03-home-welcome/B-tool-hub/S03-B-dark-compact.svg) |
| B | Dark | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S03-home-welcome/B-tool-hub/S03-B-dark-standard.png) · [SVG](../../../../../../../tmp/mock/S03-home-welcome/B-tool-hub/S03-B-dark-standard.svg) |
| B | Light | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S03-home-welcome/B-tool-hub/S03-B-light-compact.png) · [SVG](../../../../../../../tmp/mock/S03-home-welcome/B-tool-hub/S03-B-light-compact.svg) |
| B | Light | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S03-home-welcome/B-tool-hub/S03-B-light-standard.png) · [SVG](../../../../../../../tmp/mock/S03-home-welcome/B-tool-hub/S03-B-light-standard.svg) |
| B | Light | Standard 1440 × 900 | Windows 11 | বাংলা | Bengali UI and document | [PNG](../../../../../../../tmp/mock/S03-home-welcome/B-tool-hub/S03-B-light-standard-bengali.png) · [SVG](../../../../../../../tmp/mock/S03-home-welcome/B-tool-hub/S03-B-light-standard-bengali.svg) |
| B | Light | Compact 1280 × 720 | Windows 11 | English | State: first run / empty | [PNG](../../../../../../../tmp/mock/S03-home-welcome/B-tool-hub/S03-B-light-compact-state-first-run.png) · [SVG](../../../../../../../tmp/mock/S03-home-welcome/B-tool-hub/S03-B-light-compact-state-first-run.svg) |
| C | Dark | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S03-home-welcome/C-workspace-rail/S03-C-dark-compact.png) · [SVG](../../../../../../../tmp/mock/S03-home-welcome/C-workspace-rail/S03-C-dark-compact.svg) |
| C | Dark | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S03-home-welcome/C-workspace-rail/S03-C-dark-standard.png) · [SVG](../../../../../../../tmp/mock/S03-home-welcome/C-workspace-rail/S03-C-dark-standard.svg) |
| C | Light | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S03-home-welcome/C-workspace-rail/S03-C-light-compact.png) · [SVG](../../../../../../../tmp/mock/S03-home-welcome/C-workspace-rail/S03-C-light-compact.svg) |
| C | Light | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S03-home-welcome/C-workspace-rail/S03-C-light-standard.png) · [SVG](../../../../../../../tmp/mock/S03-home-welcome/C-workspace-rail/S03-C-light-standard.svg) |
| C | Light | Standard 1440 × 900 | Windows 11 | বাংলা | Bengali UI and document | [PNG](../../../../../../../tmp/mock/S03-home-welcome/C-workspace-rail/S03-C-light-standard-bengali.png) · [SVG](../../../../../../../tmp/mock/S03-home-welcome/C-workspace-rail/S03-C-light-standard-bengali.svg) |
| C | Light | Compact 1280 × 720 | Windows 11 | English | State: first run / empty | [PNG](../../../../../../../tmp/mock/S03-home-welcome/C-workspace-rail/S03-C-light-compact-state-first-run.png) · [SVG](../../../../../../../tmp/mock/S03-home-welcome/C-workspace-rail/S03-C-light-compact-state-first-run.svg) |

### S04 — PDF document reader

Notes: [S04 README](S04-pdf-reader/README.md)

| Alt. | Theme | Window size | Platform | Language | Variant | Files |
|---|---|---|---|---|---|---|
| A | Dark | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S04-pdf-reader/A-ribbon-workspace/S04-A-dark-compact.png) · [SVG](../../../../../../../tmp/mock/S04-pdf-reader/A-ribbon-workspace/S04-A-dark-compact.svg) |
| A | Dark | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S04-pdf-reader/A-ribbon-workspace/S04-A-dark-standard.png) · [SVG](../../../../../../../tmp/mock/S04-pdf-reader/A-ribbon-workspace/S04-A-dark-standard.svg) |
| A | Light | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S04-pdf-reader/A-ribbon-workspace/S04-A-light-compact.png) · [SVG](../../../../../../../tmp/mock/S04-pdf-reader/A-ribbon-workspace/S04-A-light-compact.svg) |
| A | Light | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S04-pdf-reader/A-ribbon-workspace/S04-A-light-standard.png) · [SVG](../../../../../../../tmp/mock/S04-pdf-reader/A-ribbon-workspace/S04-A-light-standard.svg) |
| A | Light | Standard 1440 × 900 | Windows 11 | বাংলা | Bengali UI and document | [PNG](../../../../../../../tmp/mock/S04-pdf-reader/A-ribbon-workspace/S04-A-light-standard-bengali.png) · [SVG](../../../../../../../tmp/mock/S04-pdf-reader/A-ribbon-workspace/S04-A-light-standard-bengali.svg) |
| A | Dark | Compact 1280 × 720 | Windows 11 | English | State: password required | [PNG](../../../../../../../tmp/mock/S04-pdf-reader/A-ribbon-workspace/S04-A-dark-compact-state-password.png) · [SVG](../../../../../../../tmp/mock/S04-pdf-reader/A-ribbon-workspace/S04-A-dark-compact-state-password.svg) |
| B | Dark | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S04-pdf-reader/B-tool-hub/S04-B-dark-compact.png) · [SVG](../../../../../../../tmp/mock/S04-pdf-reader/B-tool-hub/S04-B-dark-compact.svg) |
| B | Dark | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S04-pdf-reader/B-tool-hub/S04-B-dark-standard.png) · [SVG](../../../../../../../tmp/mock/S04-pdf-reader/B-tool-hub/S04-B-dark-standard.svg) |
| B | Light | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S04-pdf-reader/B-tool-hub/S04-B-light-compact.png) · [SVG](../../../../../../../tmp/mock/S04-pdf-reader/B-tool-hub/S04-B-light-compact.svg) |
| B | Light | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S04-pdf-reader/B-tool-hub/S04-B-light-standard.png) · [SVG](../../../../../../../tmp/mock/S04-pdf-reader/B-tool-hub/S04-B-light-standard.svg) |
| B | Light | Standard 1440 × 900 | Windows 11 | বাংলা | Bengali UI and document | [PNG](../../../../../../../tmp/mock/S04-pdf-reader/B-tool-hub/S04-B-light-standard-bengali.png) · [SVG](../../../../../../../tmp/mock/S04-pdf-reader/B-tool-hub/S04-B-light-standard-bengali.svg) |
| B | Dark | Compact 1280 × 720 | Windows 11 | English | State: password required | [PNG](../../../../../../../tmp/mock/S04-pdf-reader/B-tool-hub/S04-B-dark-compact-state-password.png) · [SVG](../../../../../../../tmp/mock/S04-pdf-reader/B-tool-hub/S04-B-dark-compact-state-password.svg) |
| C | Dark | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S04-pdf-reader/C-workspace-rail/S04-C-dark-compact.png) · [SVG](../../../../../../../tmp/mock/S04-pdf-reader/C-workspace-rail/S04-C-dark-compact.svg) |
| C | Dark | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S04-pdf-reader/C-workspace-rail/S04-C-dark-standard.png) · [SVG](../../../../../../../tmp/mock/S04-pdf-reader/C-workspace-rail/S04-C-dark-standard.svg) |
| C | Light | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S04-pdf-reader/C-workspace-rail/S04-C-light-compact.png) · [SVG](../../../../../../../tmp/mock/S04-pdf-reader/C-workspace-rail/S04-C-light-compact.svg) |
| C | Light | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S04-pdf-reader/C-workspace-rail/S04-C-light-standard.png) · [SVG](../../../../../../../tmp/mock/S04-pdf-reader/C-workspace-rail/S04-C-light-standard.svg) |
| C | Light | Standard 1440 × 900 | Windows 11 | বাংলা | Bengali UI and document | [PNG](../../../../../../../tmp/mock/S04-pdf-reader/C-workspace-rail/S04-C-light-standard-bengali.png) · [SVG](../../../../../../../tmp/mock/S04-pdf-reader/C-workspace-rail/S04-C-light-standard-bengali.svg) |
| C | Dark | Compact 1280 × 720 | Windows 11 | English | State: password required | [PNG](../../../../../../../tmp/mock/S04-pdf-reader/C-workspace-rail/S04-C-dark-compact-state-password.png) · [SVG](../../../../../../../tmp/mock/S04-pdf-reader/C-workspace-rail/S04-C-dark-compact-state-password.svg) |

### S05 — Navigation and thumbnail sidebar

Notes: [S05 README](S05-navigation-sidebar/README.md)

| Alt. | Theme | Window size | Platform | Language | Variant | Files |
|---|---|---|---|---|---|---|
| A | Dark | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S05-navigation-sidebar/A-ribbon-workspace/S05-A-dark-compact.png) · [SVG](../../../../../../../tmp/mock/S05-navigation-sidebar/A-ribbon-workspace/S05-A-dark-compact.svg) |
| A | Dark | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S05-navigation-sidebar/A-ribbon-workspace/S05-A-dark-standard.png) · [SVG](../../../../../../../tmp/mock/S05-navigation-sidebar/A-ribbon-workspace/S05-A-dark-standard.svg) |
| A | Light | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S05-navigation-sidebar/A-ribbon-workspace/S05-A-light-compact.png) · [SVG](../../../../../../../tmp/mock/S05-navigation-sidebar/A-ribbon-workspace/S05-A-light-compact.svg) |
| A | Light | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S05-navigation-sidebar/A-ribbon-workspace/S05-A-light-standard.png) · [SVG](../../../../../../../tmp/mock/S05-navigation-sidebar/A-ribbon-workspace/S05-A-light-standard.svg) |
| B | Dark | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S05-navigation-sidebar/B-tool-hub/S05-B-dark-compact.png) · [SVG](../../../../../../../tmp/mock/S05-navigation-sidebar/B-tool-hub/S05-B-dark-compact.svg) |
| B | Dark | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S05-navigation-sidebar/B-tool-hub/S05-B-dark-standard.png) · [SVG](../../../../../../../tmp/mock/S05-navigation-sidebar/B-tool-hub/S05-B-dark-standard.svg) |
| B | Light | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S05-navigation-sidebar/B-tool-hub/S05-B-light-compact.png) · [SVG](../../../../../../../tmp/mock/S05-navigation-sidebar/B-tool-hub/S05-B-light-compact.svg) |
| B | Light | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S05-navigation-sidebar/B-tool-hub/S05-B-light-standard.png) · [SVG](../../../../../../../tmp/mock/S05-navigation-sidebar/B-tool-hub/S05-B-light-standard.svg) |
| C | Dark | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S05-navigation-sidebar/C-workspace-rail/S05-C-dark-compact.png) · [SVG](../../../../../../../tmp/mock/S05-navigation-sidebar/C-workspace-rail/S05-C-dark-compact.svg) |
| C | Dark | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S05-navigation-sidebar/C-workspace-rail/S05-C-dark-standard.png) · [SVG](../../../../../../../tmp/mock/S05-navigation-sidebar/C-workspace-rail/S05-C-dark-standard.svg) |
| C | Light | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S05-navigation-sidebar/C-workspace-rail/S05-C-light-compact.png) · [SVG](../../../../../../../tmp/mock/S05-navigation-sidebar/C-workspace-rail/S05-C-light-compact.svg) |
| C | Light | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S05-navigation-sidebar/C-workspace-rail/S05-C-light-standard.png) · [SVG](../../../../../../../tmp/mock/S05-navigation-sidebar/C-workspace-rail/S05-C-light-standard.svg) |

### S06 — Toolbar and command system

Notes: [S06 README](S06-toolbar-command-system/README.md)

| Alt. | Theme | Window size | Platform | Language | Variant | Files |
|---|---|---|---|---|---|---|
| A | Dark | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S06-toolbar-command-system/A-ribbon-workspace/S06-A-dark-compact.png) · [SVG](../../../../../../../tmp/mock/S06-toolbar-command-system/A-ribbon-workspace/S06-A-dark-compact.svg) |
| A | Dark | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S06-toolbar-command-system/A-ribbon-workspace/S06-A-dark-standard.png) · [SVG](../../../../../../../tmp/mock/S06-toolbar-command-system/A-ribbon-workspace/S06-A-dark-standard.svg) |
| A | Light | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S06-toolbar-command-system/A-ribbon-workspace/S06-A-light-compact.png) · [SVG](../../../../../../../tmp/mock/S06-toolbar-command-system/A-ribbon-workspace/S06-A-light-compact.svg) |
| A | Light | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S06-toolbar-command-system/A-ribbon-workspace/S06-A-light-standard.png) · [SVG](../../../../../../../tmp/mock/S06-toolbar-command-system/A-ribbon-workspace/S06-A-light-standard.svg) |
| A | Dark | Standard 1440 × 900 | Windows 11 | English | Second surface: File menu | [PNG](../../../../../../../tmp/mock/S06-toolbar-command-system/A-ribbon-workspace/S06-A-dark-standard-file-menu.png) · [SVG](../../../../../../../tmp/mock/S06-toolbar-command-system/A-ribbon-workspace/S06-A-dark-standard-file-menu.svg) |
| A | Light | Standard 1440 × 900 | Windows 11 | English | Second surface: File menu | [PNG](../../../../../../../tmp/mock/S06-toolbar-command-system/A-ribbon-workspace/S06-A-light-standard-file-menu.png) · [SVG](../../../../../../../tmp/mock/S06-toolbar-command-system/A-ribbon-workspace/S06-A-light-standard-file-menu.svg) |
| B | Dark | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S06-toolbar-command-system/B-tool-hub/S06-B-dark-compact.png) · [SVG](../../../../../../../tmp/mock/S06-toolbar-command-system/B-tool-hub/S06-B-dark-compact.svg) |
| B | Dark | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S06-toolbar-command-system/B-tool-hub/S06-B-dark-standard.png) · [SVG](../../../../../../../tmp/mock/S06-toolbar-command-system/B-tool-hub/S06-B-dark-standard.svg) |
| B | Light | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S06-toolbar-command-system/B-tool-hub/S06-B-light-compact.png) · [SVG](../../../../../../../tmp/mock/S06-toolbar-command-system/B-tool-hub/S06-B-light-compact.svg) |
| B | Light | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S06-toolbar-command-system/B-tool-hub/S06-B-light-standard.png) · [SVG](../../../../../../../tmp/mock/S06-toolbar-command-system/B-tool-hub/S06-B-light-standard.svg) |
| B | Dark | Standard 1440 × 900 | Windows 11 | English | Second surface: Tools hub | [PNG](../../../../../../../tmp/mock/S06-toolbar-command-system/B-tool-hub/S06-B-dark-standard-tools-hub.png) · [SVG](../../../../../../../tmp/mock/S06-toolbar-command-system/B-tool-hub/S06-B-dark-standard-tools-hub.svg) |
| B | Light | Standard 1440 × 900 | Windows 11 | English | Second surface: Tools hub | [PNG](../../../../../../../tmp/mock/S06-toolbar-command-system/B-tool-hub/S06-B-light-standard-tools-hub.png) · [SVG](../../../../../../../tmp/mock/S06-toolbar-command-system/B-tool-hub/S06-B-light-standard-tools-hub.svg) |
| C | Dark | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S06-toolbar-command-system/C-workspace-rail/S06-C-dark-compact.png) · [SVG](../../../../../../../tmp/mock/S06-toolbar-command-system/C-workspace-rail/S06-C-dark-compact.svg) |
| C | Dark | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S06-toolbar-command-system/C-workspace-rail/S06-C-dark-standard.png) · [SVG](../../../../../../../tmp/mock/S06-toolbar-command-system/C-workspace-rail/S06-C-dark-standard.svg) |
| C | Light | Compact 1280 × 720 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S06-toolbar-command-system/C-workspace-rail/S06-C-light-compact.png) · [SVG](../../../../../../../tmp/mock/S06-toolbar-command-system/C-workspace-rail/S06-C-light-compact.svg) |
| C | Light | Standard 1440 × 900 | Windows 11 | English | — | [PNG](../../../../../../../tmp/mock/S06-toolbar-command-system/C-workspace-rail/S06-C-light-standard.png) · [SVG](../../../../../../../tmp/mock/S06-toolbar-command-system/C-workspace-rail/S06-C-light-standard.svg) |
| C | Dark | Standard 1440 × 900 | Windows 11 | English | Second surface: scoped command palette | [PNG](../../../../../../../tmp/mock/S06-toolbar-command-system/C-workspace-rail/S06-C-dark-standard-command-palette.png) · [SVG](../../../../../../../tmp/mock/S06-toolbar-command-system/C-workspace-rail/S06-C-dark-standard-command-palette.svg) |
| C | Light | Standard 1440 × 900 | Windows 11 | English | Second surface: scoped command palette | [PNG](../../../../../../../tmp/mock/S06-toolbar-command-system/C-workspace-rail/S06-C-light-standard-command-palette.png) · [SVG](../../../../../../../tmp/mock/S06-toolbar-command-system/C-workspace-rail/S06-C-light-standard-command-palette.svg) |