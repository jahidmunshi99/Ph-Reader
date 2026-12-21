# Updater Module

## Purpose

Check for and install official Ph Reader releases.

## Distribution

GitHub Releases is the planned public distribution channel. Use the
Tauri updater where appropriate.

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

-   Manual update check.
-   Automatic check toggle.
-   Stable channel by default.
-   Optional beta channel only when explicitly enabled.
-   Clear update history.
