# Ph Reader --- Build and Release Guide

## 1. Prerequisites

Install supported versions of: - Node.js LTS - pnpm - Rust stable
toolchain - Tauri platform prerequisites - Git - Platform-specific build
tools

Always consult the current Tauri 2 documentation for exact
operating-system prerequisites.

## 2. Local Development

Typical workflow, subject to the generated project configuration:

``` bash
pnpm install
pnpm tauri dev
```

Run frontend tests and Rust tests using the scripts and commands
configured in the repository.

## 3. Production Build

Use the configured Tauri build command for the current platform. Verify
the resulting artifacts on a clean test machine before release.

## 4. Release Platforms

Planned distribution: - Windows x64 installer - Windows ARM64 installer,
if supported and tested - macOS Apple Silicon installer - macOS Intel
installer, if supported - macOS universal installer, if practical and
tested

## 5. GitHub Actions

Create separate workflows for: - Pull request checks - Unit and
integration tests - Windows build - macOS build - Release packaging -
Dependency and license audit

Use protected release permissions and pinned actions where practical.

## 6. Signing

### Windows

Plan for code signing of public installers. Protect signing credentials
in repository or organization secrets and restrict workflow access.

### macOS

Plan for Developer ID signing and notarization for public distribution.
Test Gatekeeper behavior on a clean Mac.

### Application updater

Tauri updater artifacts require signing. Keep the private updater key
outside GitHub source code. Store only required secrets in protected CI
secrets. Verify signatures before installation.

## 7. GitHub Releases

Each release should include: - Version tag - Changelog - Supported
platforms - Installer assets - Checksums - Release metadata required by
updater - Known issues - Upgrade notes

## 8. Versioning

Use Semantic Versioning: - MAJOR: incompatible changes - MINOR:
backward-compatible functionality - PATCH: backward-compatible fixes

## 9. Release Checklist

-   [ ] CI passes
-   [ ] Tests pass
-   [ ] Dependency audit passes
-   [ ] License inventory updated
-   [ ] Windows installer tested
-   [ ] macOS installer tested
-   [ ] Signing verified
-   [ ] Updater metadata verified
-   [ ] Upgrade and recovery tested
-   [ ] Changelog prepared
-   [ ] Documentation updated
-   [ ] Release assets checked
