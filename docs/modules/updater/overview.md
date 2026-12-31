# Updater Module

Status: built and merged; a real update between two releases is not tried yet. Design: `docs/design/SCREENS/S21-updates.md`.
Decision: ADR 0018.

## Purpose

Check for and install official PhReader releases.

## Distribution

GitHub Releases. `src-tauri/src/updates.rs` reads the list of releases and
leaves download, check and installation to the Tauri updater.
`scripts/make-update.js` writes `update.json` for a release, with the lists
"What is new" and "What is fixed" of its notes.

## Platform notes

-   macOS builds are ad-hoc signed and not notarized (ADR 0001).
    Phase 1A showed that an in-app update works when the app is in the
    Applications folder, and fails before it was moved there. What is
    still open is in ADR 0001.
-   Windows: Windows 11 x64 only at first.

## Security

-   Update artifacts must be signed.
-   Verify signatures before installation.
-   Keep private signing keys out of the repository.
-   Use protected CI secrets.
-   Never install unsigned or invalid artifacts.
-   Validate platform and architecture.
-   Show version and release notes.
-   Handle failed downloads and installs safely.

## User Controls

-   The welcome card of the first start asks whether to enable automatic
    update checks and tells the network destination and what is sent
    (decision D12). It stays on Home until it is answered (`checkUpdates` is
    `null`), and nothing is checked before that.
-   Manual update check (always available).
-   Automatic check toggle.
-   Stable channel by default.
-   Optional beta channel only when explicitly enabled.
-   Clear update history.
-   A banner in the window tells of a version that an automatic check
    found. Closed, it comes back at the next start of the app.
-   Skip a version: it is not marked again; a newer one is.
