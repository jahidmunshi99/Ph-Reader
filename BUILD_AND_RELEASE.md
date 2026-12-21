# Ph Reader --- Build and Release Guide

## 1. Prerequisites

Install supported versions of: - Node.js LTS - pnpm - Rust stable
toolchain - Tauri platform prerequisites - Git - Platform-specific build
tools

Always consult the current Tauri 2 documentation for exact
operating-system prerequisites.

## 2. Local Development

Not applicable yet: no application code may exist until the complete
UI/UX design is approved (see `ROADMAP.md`, Phase 0.5). After approval,
the typical workflow, subject to the generated project configuration,
will be:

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

Planned distribution:

-   Windows 11 x64: NSIS per-user installer (no administrator rights
    required). MSI optional for managed environments. Windows 10 is not
    promised.
-   Windows 11 ARM64: evaluated separately; decision documented before
    implementation.
-   macOS: ad-hoc signed DMG and/or ZIP, direct download from GitHub
    Releases. Apple Silicon first; Intel support and the minimum macOS
    version are open items to be set in Phase 1A (see
    `docs/decisions/0000-phase-0-decision-record.md`, item O2).
-   Not planned: Mac App Store, Homebrew Cask (requires notarization),
    Microsoft Store (not evaluated).

## 5. GitHub Actions

Create separate workflows for: - Pull request checks - Unit and
integration tests - Windows build - macOS build - Release packaging -
Dependency and license audit

Use protected release permissions and pinned actions where practical.

## 6. Signing

### Windows

-   Route: apply to **SignPath Foundation** (free code signing for
    qualifying open-source projects). Requirements include OSI-licensed
    components only, reproducible CI builds, MFA for all team members,
    manual approval of each release, an already-released version, and a
    published code-signing policy.
-   Fallback: a paid OV certificate on a cloud HSM. **Do not purchase or
    commit to any paid service without a confirmed quotation and
    explicit project-owner approval.**
-   Since 1 March 2026 public code-signing certificates are valid for at
    most 460 days; plan renewals accordingly.
-   Azure Artifact Signing is currently available only to organisations
    in the US/Canada; it is not an option for this project today.
-   Until signing is in place, Windows installers trigger SmartScreen
    warnings; document this honestly (open item O5).

### macOS

-   No Apple Developer Program enrolment (decision D11, ADR 0001).
-   Ad-hoc sign the app bundle and every bundled binary
    (`"signingIdentity": "-"` in Tauri). Apple Silicon requires at least
    an ad-hoc signature for downloaded apps to run.
-   macOS builds are **not notarized and not verified by Apple**. Never
    state otherwise in release notes, the website, or the app.
-   Publish manual installation steps: open the DMG, copy to
    Applications, launch, see the Gatekeeper warning, then open
    **System Settings → Privacy & Security → Open Anyway** (macOS 15+
    no longer allows Control-click → Open).
-   Never instruct users to disable Gatekeeper or SIP globally.
-   Test first launch and in-app update behaviour on a clean Mac.

### Application updater

Tauri updater artifacts require signing (minisign), independently of OS
code signing. Keep the private updater key outside GitHub source code,
with an offline backup; losing it prevents all future automatic updates
for existing installs. Store only required secrets in protected CI
environments with required reviewers. Verify signatures before
installation and fail closed. Automatic update checks are enabled only
if the user agrees on first launch (decision D12).

## 7. GitHub Releases

Each release should include: - Version tag - Changelog - Supported
platforms - Installer assets - Checksums - Release metadata required by
updater - Known issues - Upgrade notes

## 8. Versioning

Use Semantic Versioning: - MAJOR: incompatible changes - MINOR:
backward-compatible functionality - PATCH: backward-compatible fixes

## 9. Release Checklist

-   [ ] `LICENSE`/`NOTICE` copyright placeholder replaced with the
    confirmed legal name
-   [ ] macOS release notes state builds are not notarized
-   [ ] CI passes
-   [ ] Tests pass
-   [ ] Dependency audit passes
-   [ ] License inventory updated
-   [ ] Windows installer tested
-   [ ] macOS installer tested
-   [ ] Windows signing verified (or unsigned status disclosed)
-   [ ] macOS ad-hoc signature and Gatekeeper flow verified
-   [ ] Updater metadata verified
-   [ ] Upgrade and recovery tested
-   [ ] Changelog prepared
-   [ ] Documentation updated
-   [ ] Release assets checked
