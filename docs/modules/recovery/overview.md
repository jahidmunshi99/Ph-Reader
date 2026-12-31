# Problems and Recovery

Status: built and merged; the hand test on Windows and a Mac is not done yet. Design: `docs/design/SCREENS/S24-problems.md`.
Decision: ADR 0017.

## What it does

-   Keeps unsaved changes on this computer, at most 1.5 seconds after
    each change, and offers them on Home after a crash, with what was
    changed and when. They can be restored one by one or all together, or
    discarded after a question.
-   Says why a saving failed, that the original is unchanged, and what can
    be done: trying again or saving somewhere else. A full disk is named
    with the free and the needed space.
-   Says when the helper program had to be started again while saving.
-   Says once that a file is signed, and asks before saving whether to keep
    the signature or the changes.

## Where it is

| Part | File |
|---|---|
| Banner on Home | `src/features/problems/RecoveredWork.jsx` |
| Failed saving, signed file | `src/features/problems/NotSaved.jsx`, `SignedNotice.jsx` |
| When work is kept, restored and forgotten | `src/stores/recovery-store.js` |
| The changes as text, and back with a check | `src/services/recovery/work.js` |
| Native commands | `src-tauri/src/commands/recovery.rs` |
| The folder with the work | `src-tauri/src/recovery.rs` |
| The files of open documents | `src-tauri/src/documents/kept.rs` |

## Rules

-   Nothing is applied or removed without the person, except work that was
    saved, undone or given up.
-   The kept text is checked like every other input before it is used. Work
    that cannot be read stays kept, and the banner says so.
-   Restored work stays kept until it is saved, so a second crash costs
    nothing.
-   When the same file is open without changes, its tab is closed. When it
    has changes, both stay open.

## Not kept

-   Files with a password, and files with pages of one.
-   Marks for redaction.
-   Words in a field or a comment that were not confirmed yet.
-   Changes in dialogs that are still open.

## Tests

`src-tauri/tests/recovery.rs`, `src/services/recovery/work.test.js`,
`tests/e2e/recovery.spec.js`. Hand test: `TESTING.md`.
