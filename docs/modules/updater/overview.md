# Updater Module

## Purpose

Check for and install official Ph Reader releases.

## Distribution

GitHub Releases is the planned public distribution channel. Use the
Tauri updater where appropriate.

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

-   First-launch prompt asking whether to enable automatic update
    checks, disclosing the network destination (GitHub Releases) and
    what is sent (decision D12).
-   Manual update check (always available).
-   Automatic check toggle.
-   Stable channel by default.
-   Optional beta channel only when explicitly enabled.
-   Clear update history.
