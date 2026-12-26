# 0017 — Unsaved work is kept as files beside the database, and only offered

- **Date:** 2026-12-25
- **Status:** Accepted (merged 2026-12-25)
- **Builds on:** [0008](0008-marks-with-qpdf.md) (changes are a list that is applied to the file as it was opened)

## Context

The approved design (S24) lists unsaved work on Home after a crash. `DATABASE.md` had planned tables for drafts. A change can include pictures of many megabytes and pages of other files, and the file on the disk can change between the crash and the next start.

## Decision

1. Each document with unsaved changes gets a folder in `unsaved-work`, in the app's local data folder: the list of changes, the file as it was opened, the files of added pages and the added pictures. Only the list is written again when something changes, in one step. The files are links where the disk allows it, and copies otherwise.
2. The list is written at most 1.5 seconds after a change.
3. Work is only offered. PhReader applies nothing by itself, and removes it only when it was saved, undone, given up or discarded after a question.
4. Restoring applies the list to the kept copy, so the document is as unsaved as before and undo works. Saving over a file that has changed since is refused, and a copy is offered.
5. Each running copy of the app holds a lock on its folder. The system lets go of it however the app ends, so work of a copy that still runs is never offered by another.
6. Nothing is kept of a file that needs a password, or that has pages of such a file, because its content would lie unprotected on the disk. Marks for redaction are not kept, because they point at the secret words.
7. Settings has a switch, on by default. Switching it off removes what is kept of the open documents.

## Alternatives

- **Saving into the PDF by itself:** changes the person's file without being asked, against the rule of this project.
- **Tables in SQLite:** large pictures and whole PDFs do not belong there (`DATABASE.md`, rule on full PDFs), and a damaged database would take the work with it.
- **Encrypting the work on protected files:** the key would have to be kept on the same computer, or be asked for again. Possible later, as a decision of its own.

## Consequences

- One new package, `fs4` (MIT or Apache-2.0), tells how much space a disk has, for the message when it is full.
- Where links are not possible, a changed document takes its size on the disk a second time until it is saved or closed.
- The last 1.5 seconds, and words in a field that were not confirmed yet, can be lost.
- Work of a later version of the list is left alone and not offered.
