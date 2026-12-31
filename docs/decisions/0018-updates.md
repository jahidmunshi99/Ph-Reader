# 0018 — Updates come from GitHub Releases, signed with the project's own key, and only after agreement

- **Date:** 2026-12-25
- **Status:** Accepted (merged 2026-12-26)
- **Builds on:** [0001](0001-macos-signing-and-distribution.md) (no Apple signing), [0006](0006-phase-1a-results-and-platforms.md) (the version number is signed too)

## Context

The approved design (S21) lets the app find, check and install a new version. Neither Windows nor Apple vouches for the files today, so PhReader's own signature is the only proof of where an update comes from.

## Decision

1. The app reads the public list of releases from `api.github.com`. A release can be installed when it has a file `update.json`, which names for each system the file and its signature. GitHub gets the name "PhReader" and what every web request has, such as the IP address; nothing about the person or their documents.
2. The `tauri-plugin-updater` does the download, the check and the installation. The interface cannot call it directly, only five commands of the app.
3. The signature covers the file and the version number. It is checked after the download and again before installing. Without a good one nothing is written to the disk. The checked file waits in a temporary file without a name, which the system removes when the app ends.
4. An automatic check runs at most once a day, and only when the person has agreed. The native side enforces both. "Not asked yet" counts as no; the question belongs to the first start (S02). Such a check opens nothing and shows no errors.
5. A beta version is one with a suffix, such as `1.0.0-beta.2`. The previews `0.x` are not beta versions. GitHub's own "pre-release" mark is not used.
6. The app asks about unsaved changes before it restarts. It does not install while a second copy runs, because the installer of Windows would end that copy without a question.
7. The private key exists only with the owner and in the protected environment `release` on GitHub. One job uses it; that job builds nothing and waits for the owner's agreement. The release stops when a signature does not belong to the public key in the app.

## Alternatives

- **The address `releases/latest/download/update.json`:** GitHub leaves out pre-releases there, and all releases are previews so far. It also cannot tell beta versions apart.
- **Signing while building:** the key would be within reach of the build scripts of hundreds of packages.
- **A server of our own:** costs money, and it would see who uses the app.
- **Installing quietly in the background:** against the approved design, and unsaved work could be lost.

## Consequences

- If the private key or its password is lost, installed copies can no longer update themselves and people must install a new version by hand. If it leaks, someone who also controls the releases could send out a false version. How it is kept is in `BUILD_AND_RELEASE.md`.
- Version 0.2.0 and older have no updater. People install the first version with one by hand.
- GitHub answers 60 questions an hour for each internet address. Behind a large shared address a check can fail; it can be tried again later.
- New Rust packages: the updater, `reqwest`, `rustls` and `semver`, with what they need. All have approved licences.
