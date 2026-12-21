# S07 — Annotation and commenting (Batch 2)

All three alternatives sit inside the accepted hybrid shell (title bar, menu bar, document tabs, workspace rail). The rail shows **Review** as active. The **Comment** menu in the menu bar lists the same commands in every alternative.

## 1 — Comments pane + inspector (`1-comments-pane/`)

- **Layout:** Review toolbar (Highlight, Underline, Strike through, Note, Text box, Drawing, Shapes, Stamp, Show filter) · left **Comments** pane (filters Type, Author, Page, Status; text filter; cards grouped by page) · page canvas · right **inspector** for the selected annotation (colour, opacity, author, date, status, Reply, Delete; Export, Import, Flatten into a copy). In Compact the inspector collapses to an icon strip.
- **Interaction:** selecting a card scrolls to and outlines the annotation; selecting an annotation selects its card. Hover on the page shows author and text.
- **Hierarchy:** Toolbar › Comments pane › (Filters, List › Page group › Card) · Canvas › Annotation · Inspector › (Style, Details, Status, Actions, All-comments actions).
- **Strength / cost:** most familiar and easiest to scan many comments; uses three columns, so the page is narrower.

## 2 — Comment mode (`2-comment-mode/`)

- **Layout:** entering Comment mode tints the toolbar, shows the markup tools and four quick colours, and a **Done** button (Esc also ends the mode). The right panel switches between **Style** (colour, opacity, quick styles, keep tool selected, author name) and **All comments**.
- **Interaction:** the chosen tool stays active until Done or Esc, so several highlights can be made in a row. Clear start and finish; fewer panels while marking up.
- **Strength / cost:** clearest for occasional users; comments list is one click away instead of always visible.

## 3 — Review stream (`3-review-stream/`)

- **Layout:** page left, **threaded comment stream** right, each thread aligned with its anchor on the page by a dashed connector. Filters at the top of the stream (All, Open, Mine, Resolved; sort by page). A **floating toolbar** appears over a text selection (Highlight, Underline, Strike, Comment).
- **Interaction:** replying happens inline (Ctrl+Enter sends, Esc cancels, Resolve). The floating toolbar is reachable with Ctrl+. as defined in Batch 1 (S06).
- **Strength / cost:** best for discussion on long documents; the biggest change from classic PDF readers.

## States in this batch

| Frame | Shows |
|---|---|
| `S07-1-light-compact-state-no-comments` | Empty state with a keyboard hint (H highlight, N note) and an Add a note button |
| `S07-2-dark-standard-state-flatten-confirm` | Flatten confirmation: always into a **new file**, choice of all or resolved comments, irreversible warning, Cancel focused |
| `S07-3-light-standard-state-read-only-annotation` | Unsupported annotation from another app kept in the file, shown read-only with a placeholder |
| `S07-{1,2,3}-hc-standard-high-contrast` | Windows contrast theme (forced colours): black surfaces, white text and borders, cyan selection; the page keeps its own colours |

## Accessibility and keyboard

- Every markup tool has a shortcut (H highlight, U underline, N note) and a menu entry (Comment menu); none is drag-only.
- Comment cards are a list; each card announces author, type, page, status and reply count.
- Status changes and new replies are announced in a polite live region.
- Colour is never the only signal: annotation type has an icon and a name; Resolved is written as text.
- High-contrast frames show that selection and focus stay visible without the accent colour.

## macOS

Shortcuts use ⌘ (⌘⇧H highlight, ⌘↩ send reply). The Comment menu is in the system menu bar.
