# 0001 — macOS signing and distribution without the Apple Developer Program

- **Date:** 2026-12-21
- **Status:** Accepted
- **Decision owner:** Project owner (decision D11 in [0000](0000-phase-0-decision-record.md))

## Context

Public macOS apps are normally signed with an Apple Developer ID certificate and notarized by Apple. That requires the Apple Developer Program (paid annual membership). The project owner decided not to enrol or pay for it, and still wants macOS to remain a supported platform.

Facts relevant to this decision (verified 2026-12-21):

- On Apple Silicon Macs, all executable code must carry at least an ad-hoc code signature to run. Tauri supports ad-hoc signing with `"signingIdentity": "-"`. Ad-hoc signing does **not** stop macOS from asking the user to approve the app in Privacy & Security settings.
- Since macOS 15 Sequoia, users can no longer Control-click → Open to bypass Gatekeeper. They must open **System Settings → Privacy & Security** and choose **Open Anyway** for software that is not notarized.
- Homebrew deprecated casks without code signing and announced it would disable casks that fail Gatekeeper checks from September 2026. Homebrew Cask is therefore not a viable distribution channel for an un-notarized app.
- macOS 26 Tahoe is the last macOS release that supports Intel Macs.

## Decision

1. Do not enrol in, or pay for, the Apple Developer Program.
2. Keep macOS as a supported development and build target. Do not remove macOS support because of this decision.
3. Build macOS releases with **ad-hoc signing** of the app bundle and every bundled binary (PDFium library, qpdf, Tesseract sidecars).
4. Distribute macOS releases as **direct downloads** from GitHub Releases (DMG and/or ZIP), with published SHA-256 checksums.
5. Documentation, release notes, the download page and the in-app About screen must say plainly that macOS builds are **not notarized and not verified by Apple**. Never claim otherwise.
6. Publish step-by-step manual installation instructions, including the Gatekeeper warning users will see and the **Privacy & Security → Open Anyway** step, with screenshots once available.
7. Never instruct users to disable Gatekeeper or System Integrity Protection globally (for example `spctl --master-disable`). Removing the quarantine attribute from the single downloaded app (`xattr -dr com.apple.quarantine "/Applications/Ph Reader.app"`) may be documented only as an advanced alternative, with a clear explanation of what it does and the advice to verify the checksum first.
8. Tauri's own updater signature (minisign) is still required and still verified before any update is installed. This is independent of Apple signing.

## Consequences

- Users see a warning on first launch and must take extra manual steps. Some users and managed (MDM) Macs will be unable or unwilling to install the app.
- The app cannot be distributed through the Mac App Store or Homebrew Cask.
- macOS may show a warning again after updates or when the app is moved. Behaviour of in-app updates for an ad-hoc signed app (quarantine, re-approval) must be verified in Phase 1A and documented.
- macOS privacy prompts (for example access to Desktop or Documents folders) are tied to the code signature; with ad-hoc signing, permissions may be requested again after each update. To be verified in Phase 1A.
- Security posture: users cannot rely on Apple's notarization malware scan. Checksums and the Tauri updater signature become the main integrity signals and must be prominent.
- The decision can be reversed later by enrolling in the program; no architecture depends on it.

## Current vs possible future distribution

| | Current (approved) | Possible future (not planned) |
|---|---|---|
| Signing | Ad-hoc (`-`) | Developer ID Application certificate |
| Apple check | None — not notarized | Notarized and stapled |
| First launch | Gatekeeper warning → Privacy & Security → Open Anyway | Opens normally |
| Requires | Nothing paid | Apple Developer Program (paid, annual) |
| Channels | Direct download (GitHub Releases) | Direct download; Homebrew Cask possible |
| Status | In effect | Only after a new explicit owner decision recorded in a new ADR that supersedes this one |

No document, build configuration or workflow may assume the future column until such an ADR exists.

## Alternatives considered

| Alternative | Why not chosen now |
|---|---|
| Apple Developer Program + notarization | Owner decision: no enrolment or payment. Would remove the warning; see "possible future" above. |
| Fully unsigned app | Does not run on Apple Silicon; ad-hoc signing is the minimum. |
| Homebrew Cask | Casks that fail Gatekeeper are disabled from September 2026. |
| Drop macOS | Owner requires macOS to stay supported. |

## Verification results (Phase 1A, 2026-12-22)

Details are in [0006](0006-phase-1a-results-and-platforms.md).

- An ad-hoc signed app with the hardened runtime cannot load PDFium unless the PDF helper has the library-validation entitlement.
- In-app update worked on an Apple M2 Mac with macOS 26.4.1 after the app was moved to Applications. Before that it failed, because macOS ran the app from a read-only copy.
- The Documents permission survived that one update. This is not proof for every update.
- Apple Silicon and Intel get separate builds. Intel is a Preview.
- Still open: the exact first-launch warnings, on macOS 15 and on the latest macOS.

## Verification that was required (Phase 1A)

- First-launch flow on the minimum supported macOS and on the latest macOS.
- In-app update of an ad-hoc signed build, including quarantine and re-approval behaviour.
- Folder-access permission persistence across updates.
- Universal vs separate Apple Silicon / Intel builds. Apple Silicon is the first priority; Intel is not permanently excluded. Findings and trade-offs are presented to the owner before platform requirements are approved.

## References

- Tauri macOS code signing (ad-hoc): https://v2.tauri.app/distribute/sign/macos/
- Apple — runtime protection changes in macOS Sequoia: https://developer.apple.com/news/?id=saqachfa
- Homebrew 5.0.0 release notes (Gatekeeper and casks): https://brew.sh/2025/11/12/homebrew-5.0.0
