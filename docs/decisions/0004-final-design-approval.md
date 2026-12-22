# 0004 — Approval of the final design

- **Date:** 2026-12-22
- **Status:** Accepted
- **Decision owner:** Project owner

## Context

No application code may be written before the owner approves the complete design. All 24 screens were shown with three alternatives each, the owner chose one for each, and the choices were redrawn with one design system.

## Decision

The owner approved the design system and all 24 screens together, at that time with burnt orange as the accent. Right after, the owner asked for another accent: a standard, professional colour as used in desktop software. The design was redrawn in blue with neutral greys, and information messages became grey. The owner approved the blue version the same day. The approved text is in [`docs/design/`](../design/README.md).

These points were proposals and were approved with it:

| # | Topic | Decision |
|---|---|---|
| 1 | Accent colour | Professional blue with neutral greys, at the owner's request (it was burnt orange). [Teal and indigo on the same screens](../phase-0.5/design-system/sheets/10-accent-options-light.png) are the other options |
| 2 | Rail | Dark in both themes |
| 3 | Bengali digits | On by default in the Bengali app, with a switch. **Replaced 2026-12-22:** 1, 2, 3 in 1.0, see [0007](0007-english-first-1-0.md) |
| 4 | Navigator (S05) | Keep headings and thumbnails together, on condition that it passes screen-reader testing; otherwise two separate lists. Test still open, see [0006](0006-phase-1a-results-and-platforms.md) |
| 5 | Component library | React Aria Components, see [0005](0005-component-library-react-aria.md) |
| 6 | Combine files | Reached from Organize pages, All tools and the Pages menu, without its own Home button |
| 7 | OCR languages | Extra languages download only when the user asks |
| 8 | Shortcuts | View-only list in 1.0 |
| 9 | Report a problem | Opens the project's GitHub page; the app sends nothing itself |
| 10 | Update check | At most once a day; sends only app version and system type |
| 11 | Mockup generator | Stays outside the repository |

## Consequences

- The Phase 0.5 exit criterion is met.
- Phase 1 starts only when the owner says so. This record does not start it.
- Significant design changes need the owner's approval first.
- Known gaps are listed in the [screen inventory](../design/SCREEN_INVENTORY.md#still-to-draw-before-the-parts-are-built).
