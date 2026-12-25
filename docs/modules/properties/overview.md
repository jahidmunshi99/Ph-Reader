# Document Properties

Status: built and merged, in testing. Design: `docs/design/SCREENS/S17-properties.md`.

## What it does

-   Shows what a document says about itself, about its file, its security,
    its fonts, and what else is in it.
-   Changes title, author, subject and keywords, and saves the result as a
    new file. The original is never changed.
-   Copies all properties as text.

## Where it is

| Part | File |
|---|---|
| The panel and its sections | `src/features/properties/` |
| What is typed, saving | `src/stores/properties-store.js` |
| Reading the description | `src/services/pdf/facts.js` |
| Changing the XMP packet | `src/services/pdf/packet.js` |
| Size of a page, contents of the file | `src/services/pdf/page-size.js`, `src/services/pdf/contents.js` |
| Native commands | `src-tauri/src/commands/properties.rs` |
| Listing fonts, writing the description | `src-tauri/src/helper/properties.rs` |

## How the description is saved

A PDF can describe itself in two places: the information dictionary and an
XMP packet. Both get the new words, so that they say the same. Only the
changed words are written. Everything else in the packet stays, such as the
sign of PDF/A. A packet that cannot be read is left out of the new file,
because it could contradict the new words. A file without a packet does not
get one.

## Limits

-   The panel shows the file as it was opened, without changes that are not
    saved yet. These changes are in the new file.
-   Fonts are those that the pages list, also when no letter uses them.
-   Scripts are looked for in the document and its form, not on pages and
    links. The panel therefore says "None found". Scripts are never run.
-   Digital signatures do not verify in the new file; the panel says so.
-   A file that does not allow changes cannot get another description.
-   Removing hidden information is part of redaction, not of this panel.

## Tests

`src-tauri/tests/properties.rs`, `src/services/pdf/packet.test.js`,
`src/services/pdf/page-size.test.js` and `tests/e2e/properties.spec.js`.
