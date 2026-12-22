# 0005 — Component library: React Aria Components

- **Date:** 2026-12-22
- **Status:** Accepted. Not installed yet.
- **Decision owner:** Project owner (closes D14 and O6 in [0000](0000-phase-0-decision-record.md))

## Context

The app needs accessible parts without a ready-made look. Radix and React Aria Components were compared on 2026-12-22 ([comparison](../phase-0.5/design-system/LIBRARY.md)).

## Decision

Use React Aria Components (Apache-2.0). The approved design needs a tree, a grid of pages, very long lists and reordering with the keyboard. React Aria has them; Radix does not list them.

## Consequences

- To test early in Phase 1: Bengali screen-reader messages, which are not built in, bundle size, and behaviour with NVDA and VoiceOver.
- If a test fails badly, the choice returns to the owner.
- Dependency and licence review happens before it is installed.
