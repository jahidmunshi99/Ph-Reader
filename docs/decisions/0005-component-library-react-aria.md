# 0005 — Component library: React Aria Components

- **Date:** 2026-12-22
- **Status:** Accepted. Installed in Phase 1B.
- **Decision owner:** Project owner (closes D14 and O6 in [0000](0000-phase-0-decision-record.md))

## Context

The app needs accessible parts without a ready-made look. Radix and React Aria Components were compared on 2026-12-22 ([comparison](../phase-0.5/design-system/LIBRARY.md)).

## Decision

Use React Aria Components (Apache-2.0). The approved design needs a tree, a grid of pages, very long lists and reordering with the keyboard. React Aria has them; Radix does not list them.

## Consequences

- Phase 1A (2026-12-22): the test page worked, there is no ready-made menu bar, and the NVDA and VoiceOver test is repeated on the real navigator ([0006](0006-phase-1a-results-and-platforms.md)). Bengali screen-reader messages are not built in and are not needed for 1.0 ([0007](0007-english-first-1-0.md)).
- If a test fails badly, the choice returns to the owner.
- Dependency and licence review happens before it is installed.
