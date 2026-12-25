# S16 Signatures

Chosen by the owner: **3, inspector tab** ([alternatives](../../phase-0.5/mockups/batch-3/S16-signatures/README.md)). Approved 2026-12-22.

![Signatures](../../phase-0.5/final-design/S16-signatures/S16-light-standard.png)

## Layout

Right panel with Signatures, Security and Document. Each signature lists five separate checks and the file's revisions.

## Behaviour

- Integrity, identity, certificate, timestamp and later changes are reported separately, never as one green tick.
- Unknown identity says it cannot be established on this computer.
- Add visual signature is labelled not a digital signature. Creating digital signatures comes after 1.0.

## As built (2026-12-24)

- The Signatures button in the Protect toolbar shows this panel in place of the list of marks. Taking a redaction tool brings the list back.
- What is wrong with a signature is also said while its card is closed.
- When the signed content was changed, identity and certificate say that they mean nothing.
- Certificate details open in a dialog of the app. Reason, place and what the author allows are under the checks.
- "View signed version" and "Compare" open a dialog with one page at a time, the two versions side by side. A button goes to the next page with a change.
- The panel says that everything was checked without the internet and that revocation is not known.
- Document lists what the file says about itself. More is in [document properties](S17-properties.md).
- Add visual signature: Type, Draw or Image. It becomes a picture in Edit, where it can be moved and resized.

## Components

Right panel, tabs, status row, tooltip. Rules: [COMPONENTS.md](../COMPONENTS.md).

## Smallest window (960 × 600)

The panel opens over the page.

## States and pictures

| Shows | Theme | Window | Files |
|---|---|---|---|
| Main view | Light | 1280 × 720 | [PNG](../../phase-0.5/final-design/S16-signatures/S16-light-compact.png) · [SVG](../../phase-0.5/final-design/S16-signatures/S16-light-compact.svg) |
| Main view | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S16-signatures/S16-light-standard.png) · [SVG](../../phase-0.5/final-design/S16-signatures/S16-light-standard.svg) |
| Main view | Dark | 1280 × 720 | [PNG](../../phase-0.5/final-design/S16-signatures/S16-dark-compact.png) · [SVG](../../phase-0.5/final-design/S16-signatures/S16-dark-compact.svg) |
| Main view | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S16-signatures/S16-dark-standard.png) · [SVG](../../phase-0.5/final-design/S16-signatures/S16-dark-standard.svg) |
| Bengali | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S16-signatures/S16-light-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S16-signatures/S16-light-standard-bengali.svg) |
| Bengali | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S16-signatures/S16-dark-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S16-signatures/S16-dark-standard-bengali.svg) |
| Changed after signing | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S16-signatures/S16-light-standard-state-modified-after-signing.png) · [SVG](../../phase-0.5/final-design/S16-signatures/S16-light-standard-state-modified-after-signing.svg) |
