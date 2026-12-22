# Phase 0.5 — Batch 5 mockups (S02, S21, S22, S23, S24)

- **Status:** for owner review. **Not an approved design** and not permission to start development.
- **Date:** 2026-12-22
- **Authorised by the owner:** 2026-12-22, together with the merge of Batch 4.
- **Format:** static PNG and SVG only. No JavaScript, no React, no HTML prototype, no application code, no packages added.
- **Scope:** the five screens left over from the design plan's Batch 4 row. With this batch, all 24 major screens (S01–S24) have three alternatives. The design system, which the plan calls Batch 5, comes next and needs its own authorisation.

## Owner's choices (2026-12-22)

| Screen | Chosen | Design |
|---|---|---|
| S02 | **2** | One welcome card |
| S21 | **1** | Dialogs from the Help menu |
| S22 | **1** | Help menu and separate windows |
| S23 | **3** | Jobs side panel |
| S24 | **2** | Banners first |

This is a review choice, not final design approval.

To settle in the final complete design, as a result of these choices:

- S21-1 has no place for the automatic-check switch, beta channel and update history. They belong in the Updates section of the Settings page chosen in S20-2.
- S21-1 does not show how an automatic check announces a new version. It should not open a dialog over the document by itself.
- S23-3 shows a failure only in the panel, so a failed job also uses the S24-2 banner.

## How this batch works

Same as Batches 2 to 4: the **hybrid app frame** (title bar, menu bar, document tabs, workspace rail on the left, panels on the right) is identical in every frame, and the three alternatives (**1, 2, 3**) are different designs of each screen's own content. They follow [`../../UI_UX_DESIGN_PLAN.md`](../../UI_UX_DESIGN_PLAN.md). Context panels are on the right, as the owner chose in Batch 3; the left side is for navigation.

| Screen | 1 | 2 | 3 |
|---|---|---|---|
| [S02 First run and onboarding](S02-first-run/README.md) | Setup wizard | One welcome card | Questions in place |
| [S21 Update management](S21-updates/README.md) | Dialogs from the Help menu | Notification and Settings page | Update side panel |
| [S22 Help, about and licences](S22-help-about-licences/README.md) | Help menu and separate windows | Help centre in a tab | Help beside the document |
| [S23 Background tasks and notifications](S23-background-tasks/README.md) | Status strip and pop-up list | Notifications and a Jobs page | Jobs side panel |
| [S24 Errors, warnings and recovery](S24-errors-recovery/README.md) | Dialogs | Banners first | Issues side panel |

## Recommendation

| Screen | Suggested | Why |
|---|---|---|
| S02 | 2 | One press to start, and the update choice is still in plain view |
| S21 | 2 | Builds on the Settings page chosen in S20 and does not interrupt reading |
| S22 | 2 | Same layout as the chosen Settings page, with room for long licence texts |
| S23 | 3 | The rail already has Jobs, and panels on the right follow the earlier choices |
| S24 | 2 | Keeps work going; a dialog appears only when a choice cannot wait. Also covers the weak spot of S23-3 |

## What is in this batch

| | Frames |
|---|---|
| Core: 5 screens × 3 alternatives × light and dark × Compact (1280 × 720) and Standard (1440 × 900) | 60 |
| Bengali UI: every alternative | 15 |
| High contrast: S24-2 | 1 |
| States (listed in each screen README) | 40 |
| **Total** | **116 PNG + 116 SVG** |

### Naming

```
batch-5/<screen>/<1|2|3>-<name>/<screen>-<1|2|3>-<light|dark|hc>-<compact|standard>[-variant].png|.svg
```

### How to read the mockups

- Sample content (names, files, versions, dates) is invented. Inter stands in for the OS fonts; Bengali uses Noto Sans Bengali; icons are simple line icons drawn for the mockups; the accent colour and app mark are placeholders.
- Windows 11 chrome is shown, except for one macOS frame each in S21 and S22.
- The app frame is unchanged. The Jobs number and the Settings mark in the rail now follow what each frame shows.
- S23-2 uses a Jobs page instead of the plan's top-bar panel, because the approved frame has no top bar and a right-hand panel would repeat S23-3.

## Accessibility summary

- Text uses the Batch 1 colour tokens; all text pairs used here are at least 4.5:1. Status is always icon + text.
- Focus rings are drawn where a field is active; dialogs keep focus inside and return it on close.
- Two known gaps are carried over to the design system: decorative borders are 1.4–1.6:1 (input fields already use a darker border), and S24-2 is the only high-contrast frame in this batch.

## Open questions for the owner

1. ~~Pick 1, 2 or 3 for each screen~~ (answered 2026-12-22: S02 2, S21 1, S22 1, S23 3, S24 2).
2. **Report a problem:** may this open the project's GitHub issues page in the browser, where the user writes and sends the report themselves? GitHub issues are public if the repository is public, so the app would say so first. **Working assumption (not an owner decision):** yes, and Ph Reader never sends crash or usage reports by itself.

### Assumptions to verify later

- Automatic checks run at most once a day.
- An update check sends only the app version and system type, besides the IP address any website sees. To be verified in Phase 1 against the real updater, before the text is final.
- Carried over from Batch 4, still not owner decisions: extra OCR languages download only on request; shortcuts are view only in 1.0.

## Files index

| Screen | Alt. | Theme | Size | Language | Variant | Files |
|---|---|---|---|---|---|---|
| S02 | 1 | Dark | Compact 1280 × 720 | English | — | [PNG](S02-first-run/1-setup-wizard/S02-1-dark-compact.png) · [SVG](S02-first-run/1-setup-wizard/S02-1-dark-compact.svg) |
| S02 | 1 | Dark | Standard 1440 × 900 | English | step 2 appearance | [PNG](S02-first-run/1-setup-wizard/S02-1-dark-standard-state-step-2-appearance.png) · [SVG](S02-first-run/1-setup-wizard/S02-1-dark-standard-state-step-2-appearance.svg) |
| S02 | 1 | Dark | Standard 1440 × 900 | English | — | [PNG](S02-first-run/1-setup-wizard/S02-1-dark-standard.png) · [SVG](S02-first-run/1-setup-wizard/S02-1-dark-standard.svg) |
| S02 | 1 | Light | Compact 1280 × 720 | English | — | [PNG](S02-first-run/1-setup-wizard/S02-1-light-compact.png) · [SVG](S02-first-run/1-setup-wizard/S02-1-light-compact.svg) |
| S02 | 1 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S02-first-run/1-setup-wizard/S02-1-light-standard-bengali.png) · [SVG](S02-first-run/1-setup-wizard/S02-1-light-standard-bengali.svg) |
| S02 | 1 | Light | Standard 1440 × 900 | English | step 1 language | [PNG](S02-first-run/1-setup-wizard/S02-1-light-standard-state-step-1-language.png) · [SVG](S02-first-run/1-setup-wizard/S02-1-light-standard-state-step-1-language.svg) |
| S02 | 1 | Light | Standard 1440 × 900 | English | step 4 default app | [PNG](S02-first-run/1-setup-wizard/S02-1-light-standard-state-step-4-default-app.png) · [SVG](S02-first-run/1-setup-wizard/S02-1-light-standard-state-step-4-default-app.svg) |
| S02 | 1 | Light | Standard 1440 × 900 | English | summary | [PNG](S02-first-run/1-setup-wizard/S02-1-light-standard-state-summary.png) · [SVG](S02-first-run/1-setup-wizard/S02-1-light-standard-state-summary.svg) |
| S02 | 1 | Light | Standard 1440 × 900 | English | — | [PNG](S02-first-run/1-setup-wizard/S02-1-light-standard.png) · [SVG](S02-first-run/1-setup-wizard/S02-1-light-standard.svg) |
| S02 | 2 | Dark | Compact 1280 × 720 | English | — | [PNG](S02-first-run/2-welcome-card/S02-2-dark-compact.png) · [SVG](S02-first-run/2-welcome-card/S02-2-dark-compact.svg) |
| S02 | 2 | Dark | Standard 1440 × 900 | English | — | [PNG](S02-first-run/2-welcome-card/S02-2-dark-standard.png) · [SVG](S02-first-run/2-welcome-card/S02-2-dark-standard.svg) |
| S02 | 2 | Light | Compact 1280 × 720 | English | — | [PNG](S02-first-run/2-welcome-card/S02-2-light-compact.png) · [SVG](S02-first-run/2-welcome-card/S02-2-light-compact.svg) |
| S02 | 2 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S02-first-run/2-welcome-card/S02-2-light-standard-bengali.png) · [SVG](S02-first-run/2-welcome-card/S02-2-light-standard-bengali.svg) |
| S02 | 2 | Light | Standard 1440 × 900 | English | what is sent | [PNG](S02-first-run/2-welcome-card/S02-2-light-standard-state-what-is-sent.png) · [SVG](S02-first-run/2-welcome-card/S02-2-light-standard-state-what-is-sent.svg) |
| S02 | 2 | Light | Standard 1440 × 900 | English | — | [PNG](S02-first-run/2-welcome-card/S02-2-light-standard.png) · [SVG](S02-first-run/2-welcome-card/S02-2-light-standard.svg) |
| S02 | 3 | Dark | Compact 1280 × 720 | English | — | [PNG](S02-first-run/3-in-place-questions/S02-3-dark-compact.png) · [SVG](S02-first-run/3-in-place-questions/S02-3-dark-compact.svg) |
| S02 | 3 | Dark | Standard 1440 × 900 | English | — | [PNG](S02-first-run/3-in-place-questions/S02-3-dark-standard.png) · [SVG](S02-first-run/3-in-place-questions/S02-3-dark-standard.svg) |
| S02 | 3 | Light | Compact 1280 × 720 | English | — | [PNG](S02-first-run/3-in-place-questions/S02-3-light-compact.png) · [SVG](S02-first-run/3-in-place-questions/S02-3-light-compact.svg) |
| S02 | 3 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S02-first-run/3-in-place-questions/S02-3-light-standard-bengali.png) · [SVG](S02-first-run/3-in-place-questions/S02-3-light-standard-bengali.svg) |
| S02 | 3 | Light | Standard 1440 × 900 | English | default app prompt | [PNG](S02-first-run/3-in-place-questions/S02-3-light-standard-state-default-app-prompt.png) · [SVG](S02-first-run/3-in-place-questions/S02-3-light-standard-state-default-app-prompt.svg) |
| S02 | 3 | Light | Standard 1440 × 900 | English | what is sent | [PNG](S02-first-run/3-in-place-questions/S02-3-light-standard-state-what-is-sent.png) · [SVG](S02-first-run/3-in-place-questions/S02-3-light-standard-state-what-is-sent.svg) |
| S02 | 3 | Light | Standard 1440 × 900 | English | — | [PNG](S02-first-run/3-in-place-questions/S02-3-light-standard.png) · [SVG](S02-first-run/3-in-place-questions/S02-3-light-standard.svg) |
| S21 | 1 | Dark | Compact 1280 × 720 | English | — | [PNG](S21-updates/1-update-dialogs/S21-1-dark-compact.png) · [SVG](S21-updates/1-update-dialogs/S21-1-dark-compact.svg) |
| S21 | 1 | Dark | Standard 1440 × 900 | English | downloading | [PNG](S21-updates/1-update-dialogs/S21-1-dark-standard-state-downloading.png) · [SVG](S21-updates/1-update-dialogs/S21-1-dark-standard-state-downloading.svg) |
| S21 | 1 | Dark | Standard 1440 × 900 | English | — | [PNG](S21-updates/1-update-dialogs/S21-1-dark-standard.png) · [SVG](S21-updates/1-update-dialogs/S21-1-dark-standard.svg) |
| S21 | 1 | Light | Compact 1280 × 720 | English | — | [PNG](S21-updates/1-update-dialogs/S21-1-light-compact.png) · [SVG](S21-updates/1-update-dialogs/S21-1-light-compact.svg) |
| S21 | 1 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S21-updates/1-update-dialogs/S21-1-light-standard-bengali.png) · [SVG](S21-updates/1-update-dialogs/S21-1-light-standard-bengali.svg) |
| S21 | 1 | Light | Standard 1440 × 900 | English | up to date | [PNG](S21-updates/1-update-dialogs/S21-1-light-standard-state-up-to-date.png) · [SVG](S21-updates/1-update-dialogs/S21-1-light-standard-state-up-to-date.svg) |
| S21 | 1 | Light | Standard 1440 × 900 | English | verification failed | [PNG](S21-updates/1-update-dialogs/S21-1-light-standard-state-verification-failed.png) · [SVG](S21-updates/1-update-dialogs/S21-1-light-standard-state-verification-failed.svg) |
| S21 | 1 | Light | Standard 1440 × 900 | English | — | [PNG](S21-updates/1-update-dialogs/S21-1-light-standard.png) · [SVG](S21-updates/1-update-dialogs/S21-1-light-standard.svg) |
| S21 | 2 | Dark | Compact 1280 × 720 | English | — | [PNG](S21-updates/2-notification-settings-page/S21-2-dark-compact.png) · [SVG](S21-updates/2-notification-settings-page/S21-2-dark-compact.svg) |
| S21 | 2 | Dark | Standard 1440 × 900 | English | ready to restart | [PNG](S21-updates/2-notification-settings-page/S21-2-dark-standard-state-ready-to-restart.png) · [SVG](S21-updates/2-notification-settings-page/S21-2-dark-standard-state-ready-to-restart.svg) |
| S21 | 2 | Dark | Standard 1440 × 900 | English | — | [PNG](S21-updates/2-notification-settings-page/S21-2-dark-standard.png) · [SVG](S21-updates/2-notification-settings-page/S21-2-dark-standard.svg) |
| S21 | 2 | Light | Compact 1280 × 720 | English | — | [PNG](S21-updates/2-notification-settings-page/S21-2-light-compact.png) · [SVG](S21-updates/2-notification-settings-page/S21-2-light-compact.svg) |
| S21 | 2 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S21-updates/2-notification-settings-page/S21-2-light-standard-bengali.png) · [SVG](S21-updates/2-notification-settings-page/S21-2-light-standard-bengali.svg) |
| S21 | 2 | Light | Standard 1440 × 900 | English | automatic checks off | [PNG](S21-updates/2-notification-settings-page/S21-2-light-standard-state-automatic-checks-off.png) · [SVG](S21-updates/2-notification-settings-page/S21-2-light-standard-state-automatic-checks-off.svg) |
| S21 | 2 | Light | Standard 1440 × 900 | English | notification | [PNG](S21-updates/2-notification-settings-page/S21-2-light-standard-state-notification.png) · [SVG](S21-updates/2-notification-settings-page/S21-2-light-standard-state-notification.svg) |
| S21 | 2 | Light | Standard 1440 × 900 | English | verification failed | [PNG](S21-updates/2-notification-settings-page/S21-2-light-standard-state-verification-failed.png) · [SVG](S21-updates/2-notification-settings-page/S21-2-light-standard-state-verification-failed.svg) |
| S21 | 2 | Light | Standard 1440 × 900 | English | — | [PNG](S21-updates/2-notification-settings-page/S21-2-light-standard.png) · [SVG](S21-updates/2-notification-settings-page/S21-2-light-standard.svg) |
| S21 | 3 | Dark | Compact 1280 × 720 | English | — | [PNG](S21-updates/3-update-inspector/S21-3-dark-compact.png) · [SVG](S21-updates/3-update-inspector/S21-3-dark-compact.svg) |
| S21 | 3 | Dark | Standard 1440 × 900 | English | network error | [PNG](S21-updates/3-update-inspector/S21-3-dark-standard-state-network-error.png) · [SVG](S21-updates/3-update-inspector/S21-3-dark-standard-state-network-error.svg) |
| S21 | 3 | Dark | Standard 1440 × 900 | English | — | [PNG](S21-updates/3-update-inspector/S21-3-dark-standard.png) · [SVG](S21-updates/3-update-inspector/S21-3-dark-standard.svg) |
| S21 | 3 | Light | Compact 1280 × 720 | English | — | [PNG](S21-updates/3-update-inspector/S21-3-light-compact.png) · [SVG](S21-updates/3-update-inspector/S21-3-light-compact.svg) |
| S21 | 3 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S21-updates/3-update-inspector/S21-3-light-standard-bengali.png) · [SVG](S21-updates/3-update-inspector/S21-3-light-standard-bengali.svg) |
| S21 | 3 | Light | Standard 1440 × 900 | English | install on exit | [PNG](S21-updates/3-update-inspector/S21-3-light-standard-state-install-on-exit.png) · [SVG](S21-updates/3-update-inspector/S21-3-light-standard-state-install-on-exit.svg) |
| S21 | 3 | Light | Standard 1440 × 900 + macOS menu bar | English | macos not notarized | [PNG](S21-updates/3-update-inspector/S21-3-light-standard-state-macos-not-notarized.png) · [SVG](S21-updates/3-update-inspector/S21-3-light-standard-state-macos-not-notarized.svg) |
| S21 | 3 | Light | Standard 1440 × 900 | English | — | [PNG](S21-updates/3-update-inspector/S21-3-light-standard.png) · [SVG](S21-updates/3-update-inspector/S21-3-light-standard.svg) |
| S22 | 1 | Dark | Compact 1280 × 720 | English | — | [PNG](S22-help-about-licences/1-help-menu-windows/S22-1-dark-compact.png) · [SVG](S22-help-about-licences/1-help-menu-windows/S22-1-dark-compact.svg) |
| S22 | 1 | Dark | Standard 1440 × 900 | English | shortcuts | [PNG](S22-help-about-licences/1-help-menu-windows/S22-1-dark-standard-state-shortcuts.png) · [SVG](S22-help-about-licences/1-help-menu-windows/S22-1-dark-standard-state-shortcuts.svg) |
| S22 | 1 | Dark | Standard 1440 × 900 | English | — | [PNG](S22-help-about-licences/1-help-menu-windows/S22-1-dark-standard.png) · [SVG](S22-help-about-licences/1-help-menu-windows/S22-1-dark-standard.svg) |
| S22 | 1 | Light | Compact 1280 × 720 | English | — | [PNG](S22-help-about-licences/1-help-menu-windows/S22-1-light-compact.png) · [SVG](S22-help-about-licences/1-help-menu-windows/S22-1-light-compact.svg) |
| S22 | 1 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S22-help-about-licences/1-help-menu-windows/S22-1-light-standard-bengali.png) · [SVG](S22-help-about-licences/1-help-menu-windows/S22-1-light-standard-bengali.svg) |
| S22 | 1 | Light | Standard 1440 × 900 | English | help menu | [PNG](S22-help-about-licences/1-help-menu-windows/S22-1-light-standard-state-help-menu.png) · [SVG](S22-help-about-licences/1-help-menu-windows/S22-1-light-standard-state-help-menu.svg) |
| S22 | 1 | Light | Standard 1440 × 900 | English | licences | [PNG](S22-help-about-licences/1-help-menu-windows/S22-1-light-standard-state-licences.png) · [SVG](S22-help-about-licences/1-help-menu-windows/S22-1-light-standard-state-licences.svg) |
| S22 | 1 | Light | Standard 1440 × 900 + macOS menu bar | English | macos about | [PNG](S22-help-about-licences/1-help-menu-windows/S22-1-light-standard-state-macos-about.png) · [SVG](S22-help-about-licences/1-help-menu-windows/S22-1-light-standard-state-macos-about.svg) |
| S22 | 1 | Light | Standard 1440 × 900 | English | — | [PNG](S22-help-about-licences/1-help-menu-windows/S22-1-light-standard.png) · [SVG](S22-help-about-licences/1-help-menu-windows/S22-1-light-standard.svg) |
| S22 | 2 | Dark | Compact 1280 × 720 | English | — | [PNG](S22-help-about-licences/2-help-centre-tab/S22-2-dark-compact.png) · [SVG](S22-help-about-licences/2-help-centre-tab/S22-2-dark-compact.svg) |
| S22 | 2 | Dark | Standard 1440 × 900 | English | about | [PNG](S22-help-about-licences/2-help-centre-tab/S22-2-dark-standard-state-about.png) · [SVG](S22-help-about-licences/2-help-centre-tab/S22-2-dark-standard-state-about.svg) |
| S22 | 2 | Dark | Standard 1440 × 900 | English | — | [PNG](S22-help-about-licences/2-help-centre-tab/S22-2-dark-standard.png) · [SVG](S22-help-about-licences/2-help-centre-tab/S22-2-dark-standard.svg) |
| S22 | 2 | Light | Compact 1280 × 720 | English | — | [PNG](S22-help-about-licences/2-help-centre-tab/S22-2-light-compact.png) · [SVG](S22-help-about-licences/2-help-centre-tab/S22-2-light-compact.svg) |
| S22 | 2 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S22-help-about-licences/2-help-centre-tab/S22-2-light-standard-bengali.png) · [SVG](S22-help-about-licences/2-help-centre-tab/S22-2-light-standard-bengali.svg) |
| S22 | 2 | Light | Standard 1440 × 900 | English | licences | [PNG](S22-help-about-licences/2-help-centre-tab/S22-2-light-standard-state-licences.png) · [SVG](S22-help-about-licences/2-help-centre-tab/S22-2-light-standard-state-licences.svg) |
| S22 | 2 | Light | Standard 1440 × 900 | English | shortcuts | [PNG](S22-help-about-licences/2-help-centre-tab/S22-2-light-standard-state-shortcuts.png) · [SVG](S22-help-about-licences/2-help-centre-tab/S22-2-light-standard-state-shortcuts.svg) |
| S22 | 2 | Light | Standard 1440 × 900 | English | — | [PNG](S22-help-about-licences/2-help-centre-tab/S22-2-light-standard.png) · [SVG](S22-help-about-licences/2-help-centre-tab/S22-2-light-standard.svg) |
| S22 | 3 | Dark | Compact 1280 × 720 | English | — | [PNG](S22-help-about-licences/3-help-inspector/S22-3-dark-compact.png) · [SVG](S22-help-about-licences/3-help-inspector/S22-3-dark-compact.svg) |
| S22 | 3 | Dark | Standard 1440 × 900 | English | shortcuts | [PNG](S22-help-about-licences/3-help-inspector/S22-3-dark-standard-state-shortcuts.png) · [SVG](S22-help-about-licences/3-help-inspector/S22-3-dark-standard-state-shortcuts.svg) |
| S22 | 3 | Dark | Standard 1440 × 900 | English | — | [PNG](S22-help-about-licences/3-help-inspector/S22-3-dark-standard.png) · [SVG](S22-help-about-licences/3-help-inspector/S22-3-dark-standard.svg) |
| S22 | 3 | Light | Compact 1280 × 720 | English | — | [PNG](S22-help-about-licences/3-help-inspector/S22-3-light-compact.png) · [SVG](S22-help-about-licences/3-help-inspector/S22-3-light-compact.svg) |
| S22 | 3 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S22-help-about-licences/3-help-inspector/S22-3-light-standard-bengali.png) · [SVG](S22-help-about-licences/3-help-inspector/S22-3-light-standard-bengali.svg) |
| S22 | 3 | Light | Standard 1440 × 900 | English | about licences page | [PNG](S22-help-about-licences/3-help-inspector/S22-3-light-standard-state-about-licences-page.png) · [SVG](S22-help-about-licences/3-help-inspector/S22-3-light-standard-state-about-licences-page.svg) |
| S22 | 3 | Light | Standard 1440 × 900 | English | — | [PNG](S22-help-about-licences/3-help-inspector/S22-3-light-standard.png) · [SVG](S22-help-about-licences/3-help-inspector/S22-3-light-standard.svg) |
| S23 | 1 | Dark | Compact 1280 × 720 | English | — | [PNG](S23-background-tasks/1-status-strip-popover/S23-1-dark-compact.png) · [SVG](S23-background-tasks/1-status-strip-popover/S23-1-dark-compact.svg) |
| S23 | 1 | Dark | Standard 1440 × 900 | English | — | [PNG](S23-background-tasks/1-status-strip-popover/S23-1-dark-standard.png) · [SVG](S23-background-tasks/1-status-strip-popover/S23-1-dark-standard.svg) |
| S23 | 1 | Light | Compact 1280 × 720 | English | — | [PNG](S23-background-tasks/1-status-strip-popover/S23-1-light-compact.png) · [SVG](S23-background-tasks/1-status-strip-popover/S23-1-light-compact.svg) |
| S23 | 1 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S23-background-tasks/1-status-strip-popover/S23-1-light-standard-bengali.png) · [SVG](S23-background-tasks/1-status-strip-popover/S23-1-light-standard-bengali.svg) |
| S23 | 1 | Light | Standard 1440 × 900 | English | one failed | [PNG](S23-background-tasks/1-status-strip-popover/S23-1-light-standard-state-one-failed.png) · [SVG](S23-background-tasks/1-status-strip-popover/S23-1-light-standard-state-one-failed.svg) |
| S23 | 1 | Light | Standard 1440 × 900 | English | — | [PNG](S23-background-tasks/1-status-strip-popover/S23-1-light-standard.png) · [SVG](S23-background-tasks/1-status-strip-popover/S23-1-light-standard.svg) |
| S23 | 2 | Dark | Compact 1280 × 720 | English | — | [PNG](S23-background-tasks/2-toasts-jobs-page/S23-2-dark-compact.png) · [SVG](S23-background-tasks/2-toasts-jobs-page/S23-2-dark-compact.svg) |
| S23 | 2 | Dark | Standard 1440 × 900 | English | one failed | [PNG](S23-background-tasks/2-toasts-jobs-page/S23-2-dark-standard-state-one-failed.png) · [SVG](S23-background-tasks/2-toasts-jobs-page/S23-2-dark-standard-state-one-failed.svg) |
| S23 | 2 | Dark | Standard 1440 × 900 | English | — | [PNG](S23-background-tasks/2-toasts-jobs-page/S23-2-dark-standard.png) · [SVG](S23-background-tasks/2-toasts-jobs-page/S23-2-dark-standard.svg) |
| S23 | 2 | Light | Compact 1280 × 720 | English | — | [PNG](S23-background-tasks/2-toasts-jobs-page/S23-2-light-compact.png) · [SVG](S23-background-tasks/2-toasts-jobs-page/S23-2-light-compact.svg) |
| S23 | 2 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S23-background-tasks/2-toasts-jobs-page/S23-2-light-standard-bengali.png) · [SVG](S23-background-tasks/2-toasts-jobs-page/S23-2-light-standard-bengali.svg) |
| S23 | 2 | Light | Standard 1440 × 900 | English | jobs page | [PNG](S23-background-tasks/2-toasts-jobs-page/S23-2-light-standard-state-jobs-page.png) · [SVG](S23-background-tasks/2-toasts-jobs-page/S23-2-light-standard-state-jobs-page.svg) |
| S23 | 2 | Light | Standard 1440 × 900 | English | — | [PNG](S23-background-tasks/2-toasts-jobs-page/S23-2-light-standard.png) · [SVG](S23-background-tasks/2-toasts-jobs-page/S23-2-light-standard.svg) |
| S23 | 3 | Dark | Compact 1280 × 720 | English | — | [PNG](S23-background-tasks/3-jobs-inspector/S23-3-dark-compact.png) · [SVG](S23-background-tasks/3-jobs-inspector/S23-3-dark-compact.svg) |
| S23 | 3 | Dark | Standard 1440 × 900 | English | — | [PNG](S23-background-tasks/3-jobs-inspector/S23-3-dark-standard.png) · [SVG](S23-background-tasks/3-jobs-inspector/S23-3-dark-standard.svg) |
| S23 | 3 | Light | Compact 1280 × 720 | English | — | [PNG](S23-background-tasks/3-jobs-inspector/S23-3-light-compact.png) · [SVG](S23-background-tasks/3-jobs-inspector/S23-3-light-compact.svg) |
| S23 | 3 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S23-background-tasks/3-jobs-inspector/S23-3-light-standard-bengali.png) · [SVG](S23-background-tasks/3-jobs-inspector/S23-3-light-standard-bengali.svg) |
| S23 | 3 | Light | Standard 1440 × 900 | English | no jobs | [PNG](S23-background-tasks/3-jobs-inspector/S23-3-light-standard-state-no-jobs.png) · [SVG](S23-background-tasks/3-jobs-inspector/S23-3-light-standard-state-no-jobs.svg) |
| S23 | 3 | Light | Standard 1440 × 900 | English | one failed | [PNG](S23-background-tasks/3-jobs-inspector/S23-3-light-standard-state-one-failed.png) · [SVG](S23-background-tasks/3-jobs-inspector/S23-3-light-standard-state-one-failed.svg) |
| S23 | 3 | Light | Standard 1440 × 900 | English | — | [PNG](S23-background-tasks/3-jobs-inspector/S23-3-light-standard.png) · [SVG](S23-background-tasks/3-jobs-inspector/S23-3-light-standard.svg) |
| S24 | 1 | Dark | Compact 1280 × 720 | English | — | [PNG](S24-errors-recovery/1-dialogs/S24-1-dark-compact.png) · [SVG](S24-errors-recovery/1-dialogs/S24-1-dark-compact.svg) |
| S24 | 1 | Dark | Standard 1440 × 900 | English | — | [PNG](S24-errors-recovery/1-dialogs/S24-1-dark-standard.png) · [SVG](S24-errors-recovery/1-dialogs/S24-1-dark-standard.svg) |
| S24 | 1 | Light | Compact 1280 × 720 | English | — | [PNG](S24-errors-recovery/1-dialogs/S24-1-light-compact.png) · [SVG](S24-errors-recovery/1-dialogs/S24-1-light-compact.svg) |
| S24 | 1 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S24-errors-recovery/1-dialogs/S24-1-light-standard-bengali.png) · [SVG](S24-errors-recovery/1-dialogs/S24-1-light-standard-bengali.svg) |
| S24 | 1 | Light | Standard 1440 × 900 | English | crash recovery | [PNG](S24-errors-recovery/1-dialogs/S24-1-light-standard-state-crash-recovery.png) · [SVG](S24-errors-recovery/1-dialogs/S24-1-light-standard-state-crash-recovery.svg) |
| S24 | 1 | Light | Standard 1440 × 900 | English | file locked | [PNG](S24-errors-recovery/1-dialogs/S24-1-light-standard-state-file-locked.png) · [SVG](S24-errors-recovery/1-dialogs/S24-1-light-standard-state-file-locked.svg) |
| S24 | 1 | Light | Standard 1440 × 900 | English | signature warning | [PNG](S24-errors-recovery/1-dialogs/S24-1-light-standard-state-signature-warning.png) · [SVG](S24-errors-recovery/1-dialogs/S24-1-light-standard-state-signature-warning.svg) |
| S24 | 1 | Light | Standard 1440 × 900 | English | — | [PNG](S24-errors-recovery/1-dialogs/S24-1-light-standard.png) · [SVG](S24-errors-recovery/1-dialogs/S24-1-light-standard.svg) |
| S24 | 2 | Dark | Compact 1280 × 720 | English | — | [PNG](S24-errors-recovery/2-banners-first/S24-2-dark-compact.png) · [SVG](S24-errors-recovery/2-banners-first/S24-2-dark-compact.svg) |
| S24 | 2 | Dark | Standard 1440 × 900 | English | — | [PNG](S24-errors-recovery/2-banners-first/S24-2-dark-standard.png) · [SVG](S24-errors-recovery/2-banners-first/S24-2-dark-standard.svg) |
| S24 | 2 | High contrast | Standard 1440 × 900 | English | high contrast | [PNG](S24-errors-recovery/2-banners-first/S24-2-hc-standard-high-contrast.png) · [SVG](S24-errors-recovery/2-banners-first/S24-2-hc-standard-high-contrast.svg) |
| S24 | 2 | Light | Compact 1280 × 720 | English | — | [PNG](S24-errors-recovery/2-banners-first/S24-2-light-compact.png) · [SVG](S24-errors-recovery/2-banners-first/S24-2-light-compact.svg) |
| S24 | 2 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S24-errors-recovery/2-banners-first/S24-2-light-standard-bengali.png) · [SVG](S24-errors-recovery/2-banners-first/S24-2-light-standard-bengali.svg) |
| S24 | 2 | Light | Standard 1440 × 900 | English | crash recovery | [PNG](S24-errors-recovery/2-banners-first/S24-2-light-standard-state-crash-recovery.png) · [SVG](S24-errors-recovery/2-banners-first/S24-2-light-standard-state-crash-recovery.svg) |
| S24 | 2 | Light | Standard 1440 × 900 | English | helper restarted | [PNG](S24-errors-recovery/2-banners-first/S24-2-light-standard-state-helper-restarted.png) · [SVG](S24-errors-recovery/2-banners-first/S24-2-light-standard-state-helper-restarted.svg) |
| S24 | 2 | Light | Standard 1440 × 900 | English | signature warning | [PNG](S24-errors-recovery/2-banners-first/S24-2-light-standard-state-signature-warning.png) · [SVG](S24-errors-recovery/2-banners-first/S24-2-light-standard-state-signature-warning.svg) |
| S24 | 2 | Light | Standard 1440 × 900 | English | — | [PNG](S24-errors-recovery/2-banners-first/S24-2-light-standard.png) · [SVG](S24-errors-recovery/2-banners-first/S24-2-light-standard.svg) |
| S24 | 3 | Dark | Compact 1280 × 720 | English | — | [PNG](S24-errors-recovery/3-issues-inspector/S24-3-dark-compact.png) · [SVG](S24-errors-recovery/3-issues-inspector/S24-3-dark-compact.svg) |
| S24 | 3 | Dark | Standard 1440 × 900 | English | — | [PNG](S24-errors-recovery/3-issues-inspector/S24-3-dark-standard.png) · [SVG](S24-errors-recovery/3-issues-inspector/S24-3-dark-standard.svg) |
| S24 | 3 | Light | Compact 1280 × 720 | English | — | [PNG](S24-errors-recovery/3-issues-inspector/S24-3-light-compact.png) · [SVG](S24-errors-recovery/3-issues-inspector/S24-3-light-compact.svg) |
| S24 | 3 | Light | Standard 1440 × 900 | Bengali | — | [PNG](S24-errors-recovery/3-issues-inspector/S24-3-light-standard-bengali.png) · [SVG](S24-errors-recovery/3-issues-inspector/S24-3-light-standard-bengali.svg) |
| S24 | 3 | Light | Standard 1440 × 900 | English | crash recovery | [PNG](S24-errors-recovery/3-issues-inspector/S24-3-light-standard-state-crash-recovery.png) · [SVG](S24-errors-recovery/3-issues-inspector/S24-3-light-standard-state-crash-recovery.svg) |
| S24 | 3 | Light | Standard 1440 × 900 | English | output check failed | [PNG](S24-errors-recovery/3-issues-inspector/S24-3-light-standard-state-output-check-failed.png) · [SVG](S24-errors-recovery/3-issues-inspector/S24-3-light-standard-state-output-check-failed.svg) |
| S24 | 3 | Light | Standard 1440 × 900 | English | signature warning | [PNG](S24-errors-recovery/3-issues-inspector/S24-3-light-standard-state-signature-warning.png) · [SVG](S24-errors-recovery/3-issues-inspector/S24-3-light-standard-state-signature-warning.svg) |
| S24 | 3 | Light | Standard 1440 × 900 | English | — | [PNG](S24-errors-recovery/3-issues-inspector/S24-3-light-standard.png) · [SVG](S24-errors-recovery/3-issues-inspector/S24-3-light-standard.svg) |
