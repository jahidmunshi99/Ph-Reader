# 0007 — English first: 1.0 has an English interface only

- **Date:** 2026-12-22
- **Status:** Accepted
- **Decision owner:** Project owner (replaces the Bengali row of the additional decisions in [0000](0000-phase-0-decision-record.md) and row 3 of [0004](0004-final-design-approval.md))

## Context

Earlier decisions made Bengali the default on a Bengali system and Bengali digits the default in the Bengali app. After the hand tests of Phase 1A the owner asked to give English the priority.

## Decision

| Topic | Earlier | Now |
|---|---|---|
| Default language | Bengali on a Bengali system | English everywhere |
| Interface in 1.0 | English and Bengali | English only. Bengali comes after 1.0 |
| Digits | Bengali digits in the Bengali app | 1, 2, 3. Bengali digits come with the Bengali interface |
| OCR | English and Bengali | Both are included. English is preselected |
| Inserting Bengali text into a PDF | In 1.0 | After 1.0 |

Not changed: PDFs with Bengali text open and display correctly, and the approved layout, colours and screens stay.

## Consequences

- All interface text is kept in separate files from the start, so that a language can be added without changing screens.
- Known limitation in 1.0: searching and copying Bengali text can give wrong results in some PDFs, for example those made by a browser. This must be in the release notes.
- Bengali screen-reader messages for React Aria are not needed for 1.0.
- The language choice on the first-run card (S02) and in Settings (S20) has only one entry in 1.0. How to show it is proposed to the owner before those screens are built.
