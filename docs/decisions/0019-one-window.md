# 0019 — Files that are opened outside come into the window that is there

- **Date:** 2026-12-26
- **Status:** Accepted

## Context

On Windows every double-click on a PDF starts the program again. Until 0.2.0 that gave a second window, which the design with tabs does not have. macOS starts an app only once, but asks it to open files with an event, and the app has to say that it can open PDFs.

## Decision

1. On Windows the package `tauri-plugin-single-instance` (MIT or Apache-2.0, by the makers of Tauri) finds a running copy and gives it the names of the files. The new copy ends.
2. When the running copy does not answer within five seconds, the new one starts again with a window of its own (`--own-window`). A copy that hangs must never keep a person from reading a file.
3. On macOS the app says in its description that it opens PDFs, as an alternative: the default program stays the one the person has. The files come with the event of the system.
4. Both ways put the files on one list. The interface gets an event without content and asks for the list, so files that come before it listens are not lost. It gets numbers, never paths.

## Changed on 2026-12-31

Several files that are opened at once start several copies at once, and a slow computer could take longer than five seconds until the first one listens. A copy without an answer now starts again and asks the running one again, up to four times, and only then opens a window of its own.

## Alternatives

- **One window for each file:** the design has tabs, and unsaved work and Jobs belong to one window.
- **Own code for the messages between the copies:** needs unsafe code, which this project does not allow.

## Consequences

- One new package on Windows, and its licence in the list.
- Two copies can still run for a moment or after a hang, so the database and the unsaved work stay safe for several copies.
