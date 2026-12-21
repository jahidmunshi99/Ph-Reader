# S05 — Navigation and thumbnail sidebar (Batch 1)

Status: **for owner review**. Not an approved design.

Frames: light and dark at Compact and Standard for each alternative. The thumbnail view appears in the S01 frames of A and B. The S05 frames focus on the outline and the other navigation lists.

---

## Alternative A — Tabbed left pane (Ribbon)

Files: [`A-ribbon-workspace/`](A-ribbon-workspace/)

**Layout.** The pane-tab strip (Thumbnails, Outline, Attachments, Layers, Comments, Search) has **Outline** active. The Outline panel has a filter box, a tree with page numbers, the current section highlighted (2.1 Principal indicators), and a footer with Expand all / Collapse. In S01-A the Thumbnails panel shows a size slider, the current page with an accent frame, and a **Scanned** badge on page 5.

**Interaction.** One panel is open at a time. Choosing the active tab again closes the pane. The pane is resizable (drag the edge or Alt+Shift+arrow keys). The outline follows scrolling.

**Accessibility.** The strip is a vertical tab list. The outline is a tree (arrow keys, Enter jumps, * expands all). Thumbnails are a grid of page buttons labelled "Page 5, scanned, no text".

---

## Alternative B — Single toggle drawer (Tool hub)

Files: [`B-tool-hub/`](B-tool-hub/)

**Layout.** One drawer with a segmented control **Pages | Outline | Files**. Outline is selected, with a heading filter, tree and page numbers. The footer shows the attachment count and the note that the drawer closes on small windows unless pinned. At **Compact** the drawer is an overlay with a scrim and a **pin** button.

**Interaction.** The drawer toggles from the floating controls or with Ctrl/⌘+Shift+B. Choosing an outline item at Compact jumps and closes the drawer, unless it is pinned.

**Accessibility.** The segmented control is a tab list. When open as an overlay, the drawer is a non-modal dialog that keeps focus until Esc.

---

## Alternative C — Combined navigator (Workspace rail)

Files: [`C-workspace-rail/`](C-workspace-rail/)

**Layout.** A **Navigator** panel combines the outline tree with **page thumbnails inline under each expanded heading** (2.1 shows pages 3–4, 2.2 shows pages 5–6 with a scanned badge). Each heading shows its page range. One filter box filters headings and pages together. **Attachments** and **Layers** move to the right inspector:
- Attachments list file name and size, with "Not opened" on the spreadsheet, a Save copy button, and a warning: "Attachments never open automatically. Save a copy, then open it yourself."
- Layers are read-only visibility toggles. Showing a layer changes only the view.

**Accessibility.** This is the hardest alternative to make accessible, because it mixes a tree with grids. The proposed model is a tree whose expanded heading contains one row of page buttons. Left and right arrows collapse and expand, Down enters the thumbnail row, and Enter jumps. This needs screen-reader testing before approval.

---

## States (all alternatives)

| State | Behaviour |
|---|---|
| No outline | "This document has no outline." with a suggestion to use Pages. In C the navigator falls back to a plain thumbnail grid. |
| 1,000+ pages | Virtualised list. A thumbnail size slider (A) or zoom (B, C). Page labels such as "iii" are supported. |
| Scanned pages | "Scanned" badge with a link to Recognise text (S12). |
| Attachments | Untrusted. Never opened automatically. Saving a copy needs an explicit action. |
| Layers | Read-only in 1.0. |
