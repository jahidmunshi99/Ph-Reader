# S11 — Search and advanced search (Batch 2)

All three alternatives sit inside the hybrid shell with **Read** active on the rail. Ctrl+F (⌘F) always opens quick search; the command palette (Ctrl+K) is for commands, not document text.

## 1 — Find bar + results pane (`1-find-bar-results-pane/`)

- **Layout:** a find bar under the toolbar (query, "3 of 23", previous/next, Aa, Whole word, Comments too, Advanced search…, close) and a left **Search results** pane with snippets grouped by page. The current match is outlined on the page.
- **Strength / cost:** familiar from browsers and office apps; two rows of chrome above the page.

## 2 — Search panel (`2-search-panel/`)

- **Layout:** search field in the workspace toolbar, results in the right panel grouped by page with filter chips (Aa, Whole word, Comments) and a count. Match positions are marked on the scrollbar.
- **Search all open documents:** an icon button next to the query field widens the search to every open file (owner decision 2026-12-21).
- **Strength / cost:** keeps the page wide on the left and results beside it; the right panel competes with the inspector.

## 3 — Search workspace (`3-search-workspace/`)

- **Layout:** a full-width search view across **all open documents**: large query field, scope selector, filters column (documents with counts, look in page text / comments / bookmarks / form fields, whole word, match case) and result cards with page preview, snippet and **Open at result**. Esc returns to the document.
- **Strength / cost:** best for searching several files; a context switch away from the page.

## States in this batch

| Frame | Shows |
|---|---|
| `S11-{1,2,3}-light-standard-bengali` | Bengali UI and a Bengali query (আর্সেনিক) with Bengali digits |
| `S11-1-light-compact-state-no-results` | No matches, a spelling suggestion, and a note that 3 scanned pages were not searched |
| `S11-2-dark-standard-state-scanned-pages` | "5 pages have no text" with **Recognise text on 5 pages…** (links to OCR, S12) |
| `S11-3-light-compact-state-searching` | Searching a large document: progress, Stop, results streaming in |

## Accessibility and keyboard

- Enter / Shift+Enter go to next / previous match; F3 also works on Windows.
- The match count is a polite live region ("3 of 23").
- Matches are shown with a highlight **and** bold text in snippets; the current match also has an outline.
- Scanned pages are never silently skipped: the user is told how many and offered OCR.
- Bengali search matches conjuncts and vowel signs as typed; digit forms (৩ / 3) match each other (to be confirmed in the search spec).

## macOS

⌘F, ⌘G / ⇧⌘G for next / previous match.
