# PhReader --- Build and Release Guide

## 1. Prerequisites

-   Node.js 24 (`.nvmrc`) and pnpm; the version is in `package.json`.
-   Rust through `rustup`; `rust-toolchain.toml` chooses the version.
-   Windows: Microsoft C++ Build Tools. macOS: Xcode Command Line Tools.
-   CMake 3.22 or later. On Windows it is a part of the C++ Build Tools; on
    a Mac install it from cmake.org or with Homebrew.
-   Optional: `cargo-deny` for the licence and security check.

Always consult the current Tauri 2 documentation for exact
operating-system prerequisites.

## 2. Local Development

``` bash
pnpm install
pnpm tauri dev
```

This also builds the helper program that reads and writes PDF files, with
qpdf in it. The first time that takes a few minutes; if Tauri stops waiting,
run `pnpm dev:helper` once and start again.

Before that, `pnpm get:tesseract` builds the program that recognizes text
and fetches its language data, about 30 MB, into `src-tauri/binaries` and
`src-tauri/tessdata`. That takes one to three minutes and happens once;
later it only looks whether all is there. `cargo test` needs it too.

Checks, all of which also run for every pull request
(`.github/workflows/ci.yml`):

``` bash
pnpm check                  # format, lint, types, unit tests, npm licences
pnpm exec playwright install chromium webkit  # once, on your own computer
pnpm e2e                    # interface in a real browser, with axe
cd src-tauri
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
cargo deny check            # Rust licences, security problems, sources
```

To look at all design parts, run `pnpm dev` and open
`http://localhost:1420/tests/gallery/?theme=dark` (`light`, `dark` or
`high-contrast`).

`cargo` commands need the built interface, so run `pnpm build` once
before them.

## 3. Production Build

Run `pnpm tauri build`. The result is in `src-tauri/target/release/bundle/`:
an NSIS installer on Windows, an ad-hoc signed app on macOS. Verify
the resulting artifacts on a clean test machine before release.

Every pull request also keeps test builds for 14 days as artifacts of the
CI run: `test-build-windows-x64`, `test-build-mac-apple-silicon` and
`test-build-mac-intel-preview`, each with a picture of the started app.
They are for testing only and are not releases.

Window settings that differ per system are in
`src-tauri/tauri.windows.conf.json` and `src-tauri/tauri.macos.conf.json`.
On Windows the app draws its own title bar buttons, so the Snap Layouts
menu does not appear when the mouse rests on Maximize. `Win+Z` and the
`Win` arrow keys still work.

## 4. Release Platforms

Planned distribution:

-   Windows 11 25H2 or later, x64: NSIS per-user installer (no administrator rights
    required). MSI optional for managed environments. Windows 10 is not
    promised.
-   Windows 11 ARM64: evaluated separately; decision documented before
    implementation.
-   macOS: ad-hoc signed DMG and/or ZIP, direct download from GitHub
    Releases. macOS 15 or later. Separate builds for Apple Silicon and
    Intel; the Intel build is labelled Preview (ADR 0006).
-   Not planned: Mac App Store (requires the Apple Developer Program),
    Homebrew Cask (Homebrew disables casks that fail Gatekeeper
    checks), Microsoft Store (not evaluated).

## 5. GitHub Actions

`.github/workflows/ci.yml` runs for every pull request, with pinned
actions:

| Job | What it does |
|---|---|
| Interface | `pnpm check` |
| Interface in Chromium, Interface in WebKit | The browser tests; the one that measures times runs alone |
| Native rules and licences | `cargo fmt`, `cargo deny` |
| Build (Windows, Mac Apple Silicon, Mac Intel preview) | Rust checks and tests, the app and its installer, signature on macOS, the helper program, the program for text recognition, a start, a second start with a damaged database, on Windows also installing over version 0.1.0, the icon of PDF files and uninstalling, an old test build that updates itself to this one, a test build to download |

GitHub often has no free Apple Silicon machine and then cancels that job
after about 15 minutes. Run it again later.

`.github/workflows/release.yml` makes a release:

1.  Set the version in `package.json` and `src-tauri/Cargo.toml`, write
    `docs/releases/<version>.md` and the section in `CHANGELOG.md`, and
    merge that to `main`.
2.  Start **Release draft** by hand on `main` (Actions page, *Run
    workflow*). It repeats all checks of `ci.yml`, builds the three
    installers, waits for the owner to allow the signing (*Review
    deployments* on the page of the run), and makes a **draft** with
    checksums, `update.json`, the licence texts and the list of components. A draft is seen only by people who may write
    to the repository, and makes no tag yet.
3.  The owner reads the draft, tries the files and publishes it. Only
    this step makes the release public.
4.  Merge the change that points the download buttons in `README.md` to
    the new files.

The lists "What is new" and "What is fixed" in the notes are what the app
shows before an update, so keep these two headings and write each point on
one line. A version with a suffix, such as `1.0.0-beta.1`, is offered only to
people who switched beta versions on.

After a change of the dependencies run `node scripts/make-licences.js`;
CI stops when `src/assets/licences.json` is old.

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
-   Early **Preview/Beta** releases may be published unsigned if that
    is required to become eligible for SignPath (SignPath signs only
    projects with an existing release). They must be labelled
    Preview/Beta, and the SmartScreen warning must be documented.
-   Goal: Windows code signing in place **before the stable 1.0
    release**.

### macOS --- current distribution (ad-hoc, not notarized)

This is the only macOS distribution method currently approved (decision
D11, ADR 0001).

-   No Apple Developer Program enrolment and no payment.
-   Ad-hoc sign the app bundle and every bundled binary
    (`"signingIdentity": "-"` in Tauri). Apple Silicon requires at least
    an ad-hoc signature for downloaded apps to run.
-   macOS builds are **not notarized and not verified by Apple**. Never
    state otherwise in release notes, the website, or the app.
-   Publish SHA-256 checksums for every asset.
-   Publish manual installation steps: open the DMG, copy to
    Applications, launch, see the Gatekeeper warning, then open
    **System Settings → Privacy & Security → Open Anyway** (macOS 15+
    no longer allows Control-click → Open).
-   Never instruct users to disable Gatekeeper or SIP globally.
-   Sign the PDF helper in a separate step: only it gets the
    `com.apple.security.cs.disable-library-validation` entitlement
    (ADR 0006).
-   Test first launch and in-app updates on a real Mac. GitHub's Mac
    machines run with System Integrity Protection off and do not show
    signing problems.

### macOS --- possible future notarized distribution (not planned)

Developer ID signing and Apple notarization would remove the Gatekeeper
warning but require the Apple Developer Program. This is **not
planned**. It may only be pursued after a new, explicit owner decision
recorded as a new ADR superseding ADR 0001. Until then, no build
configuration, workflow, or document may assume notarization.

### Application updater

Tauri updater artifacts require signing (minisign), independently of OS
code signing. Keep the private updater key outside GitHub source code,
with an offline backup; losing it or its password prevents all future
automatic updates for existing installs. Store only required secrets in protected CI
environments with required reviewers. Verify signatures before
installation and fail closed. Sign the version number together with the
package and require it in the app (ADR 0006). Automatic update checks are enabled only
if the user agrees on first launch (decision D12).

The owner makes the key once, on their own computer:

1.  `npx --yes @tauri-apps/cli@2.13.1 signer generate -w ~/phreader-update.key`,
    with a strong password. Save the password in a password manager before
    typing it, and paste it from there; nobody can bring it back.
2.  Keep the file and the password in two places, not beside each other, for
    example a password manager and a USB stick.
3.  On GitHub make the environment `release` (Settings, Environments) with the
    owner as required reviewer and only the branch `main`. Add the secrets
    `TAURI_SIGNING_PRIVATE_KEY` (content of the file) and
    `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`.
4.  Put the content of `phreader-update.key.pub` into `pubkey` in
    `src-tauri/tauri.conf.json`. This part is public.

After the secrets were stored or changed, start **Check the update key** by
hand on `main` (Actions page, *Run workflow*) and allow it. It signs a text
file and compares it with the public key in the app.

"failed to fill whole buffer" means that `TAURI_SIGNING_PRIVATE_KEY` holds the
`.pub` file or only a part of the key; "Wrong password for that key" means the
password. Neither secret may end with a new line.

To change the key while it still exists, release one version that is signed
with the old key and contains the new public key.

## 7. GitHub Releases

Each release should include: - Version tag - Changelog - Supported
platforms - Installer assets - Checksums - Release metadata required by
updater - Known issues - Upgrade notes

## 8. Versioning

Use Semantic Versioning: - MAJOR: incompatible changes - MINOR:
backward-compatible functionality - PATCH: backward-compatible fixes

## 9. Release Checklist

-   [ ] macOS release notes state builds are not notarized
-   [ ] CI passes
-   [ ] Tests pass
-   [ ] Dependency audit passes
-   [ ] License inventory updated
-   [ ] Windows installer tested
-   [ ] macOS installer tested
-   [ ] Windows signing verified (or unsigned status disclosed)
-   [ ] macOS ad-hoc signature and Gatekeeper flow verified
-   [ ] The draft has `update.json`; an installed older version updates itself
    after publishing
-   [ ] Private vulnerability reporting is on (repository settings)
-   [ ] Upgrade and recovery tested
-   [ ] Changelog prepared
-   [ ] Documentation updated
-   [ ] `README.md` download buttons and table changed from "Coming soon"
    to direct links to the release assets
-   [ ] Release assets checked
