# S14 Password and protection

Chosen by the owner: **1, dialog** ([alternatives](../../phase-0.5/mockups/batch-3/S14-security-password/README.md)). Approved 2026-12-22.

![Password and protection](../../phase-0.5/final-design/S14-password/S14-light-standard.png)

## Layout

Security properties dialog with Summary, Password and Permissions. A small dialog asks for the password of a protected file.

## Behaviour

- AES-256. Saved as a new file; the original stays.
- Permissions are described as requests that other apps may ignore.
- A forgotten password cannot be recovered, and passwords are never stored.
- Caps Lock and a wrong password are reported in words.

## As built (2026-12-24)

- The toolbar has Password and Security properties. The tools of redaction are in [S15](S15-redaction.md). Signatures are added when they work; the Protect menu lists the ones that are planned as not built.
- Encryption is a line and not a list, because there is only AES-256.
- Every change is saved as a new file, with the changes that are not saved yet, and opens in a tab of its own. That includes taking the password away.
- The tab Permissions, which was not drawn, has five check marks and a password for the permissions. That one is needed when something is not allowed and must differ from the password to open.
- A file that its author has limited asks for that password before its protection can be changed.
- The strength of a password is shown in words and bars.

## Components

Dialog, tabs, password field, checkbox, notice. Rules: [COMPONENTS.md](../COMPONENTS.md).

## Smallest window (960 × 600)

Dialog fits as drawn.

## States and pictures

| Shows | Theme | Window | Files |
|---|---|---|---|
| Main view | Light | 1280 × 720 | [PNG](../../phase-0.5/final-design/S14-password/S14-light-compact.png) · [SVG](../../phase-0.5/final-design/S14-password/S14-light-compact.svg) |
| Main view | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S14-password/S14-light-standard.png) · [SVG](../../phase-0.5/final-design/S14-password/S14-light-standard.svg) |
| Main view | Dark | 1280 × 720 | [PNG](../../phase-0.5/final-design/S14-password/S14-dark-compact.png) · [SVG](../../phase-0.5/final-design/S14-password/S14-dark-compact.svg) |
| Main view | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S14-password/S14-dark-standard.png) · [SVG](../../phase-0.5/final-design/S14-password/S14-dark-standard.svg) |
| Bengali | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S14-password/S14-light-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S14-password/S14-light-standard-bengali.svg) |
| Bengali | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S14-password/S14-dark-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S14-password/S14-dark-standard-bengali.svg) |
| Main view | Light | 960 × 600 | [PNG](../../phase-0.5/final-design/S14-password/S14-light-minimum.png) · [SVG](../../phase-0.5/final-design/S14-password/S14-light-minimum.svg) |
| Opening a protected file, wrong password | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S14-password/S14-light-standard-state-password-prompt.png) · [SVG](../../phase-0.5/final-design/S14-password/S14-light-standard-state-password-prompt.svg) |
