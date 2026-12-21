# Ph Reader — Phase 0.5 UI/UX Design Plan

- **Status:** Final design plan for owner approval (revised after the owner's review on 2026-12-21). Nothing here is an approved design. Mockup production starts only after the owner explicitly approves this plan.
- **Date:** 2026-12-21
- **Companion:** [`SCREEN_INVENTORY.md`](SCREEN_INVENTORY.md) (screens S01–S24, workflows W01–W18)
- **Rules that apply:** project instructions "Mandatory UI/UX Design-First Workflow"; decisions in [`../decisions/0000-phase-0-decision-record.md`](../decisions/0000-phase-0-decision-record.md). No application code, no React components, no functional prototypes.

---

## 1. How this plan works

1. **Three design directions** (A, B, C) are defined first. Each one is a complete, coherent way to organise the whole application. They differ in **layout, navigation, interaction pattern and information architecture**, not only in colour.
2. For **every major screen** (all 24, S01–S24) this plan describes **three alternatives**, and all three will be presented as mockups. Alternative 1 belongs to direction A, 2 to B, 3 to C, and each direction stays consistent across the whole application, so that any one direction can be chosen as a whole. The owner is not asked to pick a direction first. The owner may select one complete direction or mix alternatives (for example direction B overall with alternative 3 for page management). Approval of one screen does not approve the application.
3. After the owner approves this plan, visual mockups are produced for every alternative (light and dark, at the defined window sizes). Mockups are static and non-functional (format in section 6).
4. Owner feedback → revisions → final complete design → explicit approval → documentation in `docs/design/`.

### 1.1 Deliverables per alternative (when mockups are produced)

For each screen alternative: visual mockup (light and dark), layout and component hierarchy, navigation and interaction notes, states (empty, loading, error, disabled-with-reason), behaviour at each window size, keyboard shortcuts and focus order, accessibility notes, and the components it uses from the design system.

### 1.2 Window sizes to design for

| Name | Size (logical px) | Notes |
|---|---|---|
| Minimum | 960 × 600 | Smallest supported window; side panels collapse |
| Compact | 1280 × 720 | Common laptop |
| Standard | 1440 × 900 / 1920 × 1080 | Primary design size |
| Large | 2560 × 1440 | Two-page and side-by-side layouts |

Plus display scaling at 100 %, 150 % and 200 %, and both platforms' window chrome (Windows 11 title bar; macOS traffic lights).

### 1.3 Visual identity principles

- **Reference, not copy:** Adobe Acrobat may be studied as a workflow and usability reference (which tasks exist, how they are grouped, what users expect). Ph Reader must not copy Adobe's branding, logos, icons, colour scheme, typography, layout proportions, illustrations, or any proprietary asset, and must not look like Acrobat.
- **Ph Reader identity:** a distinctive, modern, clean and professional look of its own: its own accent colour, icon treatment, app icon and empty-state style, defined in the design system.
- **Platform fit:** suitable for both Windows 11 and macOS (respecting title-bar conventions, menu bar on macOS, Ctrl/⌘ shortcuts) without imitating either OS's own apps.
- **Accessible by default:** WCAG 2.2 AA (section 5).
- **Bilingual:** every mockup set includes Bengali versions of representative screens (section 4, Localization).

---

## 2. The three design directions

### Direction A — "Ribbon Workspace" (organised by command category)

One persistent workspace. All commands live in a tabbed ribbon grouped by category: **Home, Comment, Edit, Pages, Forms, Protect, Tools (OCR, export), View**. A left navigation pane with icon tabs (thumbnails, outline, attachments, comments, search). A right "Properties" inspector appears when something is selected. Full menu bar.

```
┌ Title bar: Ph Reader — file.pdf ───────────────────────────────┐
│ File  Home  Comment  Edit  Pages  Forms  Protect  Tools  View   │  ← ribbon tabs
│ [Open][Save][Print] | [Hand][Select] | [Zoom ▾] [Fit] | [Find]  │  ← ribbon commands
├──┬──────────┬──────────────────────────────────┬───────────────┤
│▣ │Thumbnails│                                  │ Properties    │
│≡ │  ▢ 1     │          PDF PAGE CANVAS          │ (contextual)  │
│📎│  ▢ 2     │                                  │               │
│💬│  ▢ 3     │                                  │               │
├──┴──────────┴──────────────────────────────────┴───────────────┤
│ Page 3 / 120 · 125 % · Continuous · ⟳ OCR 40 %                  │  ← status bar
└────────────────────────────────────────────────────────────────┘
```

- **Navigation:** ribbon tabs + menu bar; left pane tabs; document tabs above the ribbon.
- **Interaction:** persistent tools; choose a tool on the ribbon and act on the page; options in the inspector.
- **IA:** by command category, similar to office suites.
- **Pros:** highly discoverable; familiar to office users; every command visible; easy to document.
- **Cons:** uses 110–140 px of vertical space; crowded at minimum size (ribbon must collapse to a single row); many commands visible at once can overwhelm casual readers.
- **Visual character (proposed):** neutral, compact density, crisp 1 px borders, small radii.

### Direction B — "Tool Hub + Contextual Toolbar" (organised by task, tools on demand)

A calm reading-first window with a slim top bar (document tabs, a few universal actions, search, **Tools** button). All features live in a searchable **Tools hub**. Opening a tool switches the document into that tool's mode: a single contextual toolbar appears under the top bar and a right-hand tool panel holds the options and **Done / Cancel**. A command palette (Ctrl/⌘ + K) reaches every command.

```
┌ [≡] file.pdf ×  report.pdf ×  +        [🔍 Search]  [Tools ▸] [⋯] ┐
├────────────────────────────────────────────────────────────────────┤
│ Comment tool:  [Highlight][Underline][Note][Ink][Shape]   [Done ✓] │ ← appears only in a tool
├──────────────┬─────────────────────────────────────┬───────────────┤
│ ◧ Thumbnails │                                     │ Highlight     │
│   (toggle)   │          PDF PAGE CANVAS             │ colour ●●●●   │
│              │                                     │ opacity ───   │
├──────────────┴─────────────────────────────────────┴───────────────┤
│                                     ‹ 3 / 120 ›  − 125 % +  ⛶      │ ← floating page controls
└────────────────────────────────────────────────────────────────────┘
```

- **Navigation:** Tools hub (grid of tool cards with search and "recent tools"), command palette, document tabs.
- **Interaction:** modal tools with clear entry and exit (Done/Cancel). Reading has almost no chrome.
- **IA:** by task ("Comment", "Organize pages", "Protect", "Recognise text").
- **Pros:** clean and modern; scales well to small windows; easy to add tools later; strong focus.
- **Cons:** one extra step to reach a tool; users must understand "modes"; fewer commands visible at a glance.
- **Visual character (proposed):** soft, spacious, larger radii, subtle elevation.

### Direction C — "Workspace Rail + Inspectors" (organised by stage of work)

A vertical **activity rail** on the far left switches between purpose-built workspaces: **Library, Read, Review, Edit, Organize, Protect, Process** (OCR, export, convert). Each workspace has its own layout optimised for the job — Organize fills the window with a page grid; Review shows the document beside a comment stream; Protect shows a checklist inspector. A **floating mini-toolbar** appears next to the current selection. Keyboard-first: Ctrl/⌘ + 1…7 switches workspaces.

```
┌───┬────────────────────────────────────────────────────────────────┐
│ ⌂ │ file.pdf ×  report.pdf ×                         [⌘K]  [⚙]      │
│ 📖│────────────────────────────────────────────────────┬───────────┤
│ 💬│                                                    │ Comments  │
│ ✎ │          PDF PAGE CANVAS                           │ ▸ Ana p.3 │
│ ▦ │        ┌───────────────────┐                       │ ▸ Me  p.7 │
│ 🛡│        │ [H][U][S][💬][⋯]  │ ← floating at selection│           │
│ ⚙ │        └───────────────────┘                       │           │
│   │                                                    │           │
└───┴────────────────────────────────────────────────────┴───────────┘
  rail: Library · Read · Review · Edit · Organize · Protect · Process
```

- **Navigation:** activity rail (workspaces) + document tabs + command palette.
- **Interaction:** selection-driven; tools appear where the user is working; inspectors on the right.
- **IA:** by stage of work (read → review → edit → organise → protect → process).
- **Pros:** each task gets its best layout; very efficient for frequent users; the rail scales to post-1.0 features (Library, Compare).
- **Cons:** most layouts to design and maintain; risk of inconsistency between workspaces; floating toolbars must be designed carefully for accessibility and can hide content; steeper learning curve.
- **Visual character (proposed):** professional-tool look, strong contrast, dark-theme-first, medium density.

### 2.1 Direction comparison

| Criterion | A Ribbon | B Tool hub | C Workspace rail |
|---|---|---|---|
| Discoverability for new users | ★★★ | ★★ | ★★ |
| Speed for frequent users | ★★ | ★★ | ★★★ |
| Reading focus / calm | ★ | ★★★ | ★★ |
| Behaviour at 960 × 600 | ★ | ★★★ | ★★ |
| Keyboard and screen-reader simplicity | ★★★ (predictable) | ★★ (modes must be announced) | ★★ (floating UI needs care) |
| Effort to design and build | Medium | Medium | High |
| Room for post-1.0 features | ★★ (more tabs) | ★★★ (more cards) | ★★★ (more workspaces) |

---

## 3. Screen-by-screen alternatives

Each screen lists three alternatives: **1 (A), 2 (B), 3 (C)**, followed by key trade-offs and accessibility notes.

### S01 — Main application window and shell
1. **Ribbon shell.** Menu bar, document tabs, ribbon (collapsible to tab names only), left icon pane, right inspector, status bar. At minimum size the ribbon collapses and panes become overlays.
2. **Minimal shell.** Slim top bar with tabs, search, Tools and overflow menu; contextual toolbar only in a tool; floating page controls at the bottom; panels toggle as overlays on small windows.
3. **Rail shell.** Activity rail + tabs + per-workspace layout; inspector on the right; status shown in the rail footer (jobs, update badge).
- **Trade-offs:** 1 is most predictable; 2 maximises page area; 3 optimises per task but needs the most design work.
- **Accessibility:** landmark regions (banner, navigation, main, complementary); F6 cycles between regions in all three; the rail in 3 is a vertical tab list.

### S02 — First-run and onboarding
1. **Classic setup wizard.** Modal dialog, 4 numbered steps (Language → Theme → Updates & privacy → Default app guidance), Back/Next, summary page.
2. **Single welcome card.** One scrollable card on the Home screen with all choices pre-filled with safe defaults (update checks **not** pre-selected); "Start" button; can be dismissed and revisited from Settings.
3. **Inline progressive prompts.** No wizard. Language/theme detected from the OS; the update-check consent appears as a non-blocking banner at first launch; default-app guidance appears the first time a user opens a PDF from Explorer/Finder.
- **Must exist in all three:** explicit, unticked consent for automatic update checks with the network destination and data sent (D12); a link to change it later.
- **Trade-offs:** 1 guarantees every choice is seen but delays first use; 2 balances; 3 is fastest but the consent banner can be ignored (it must stay until answered).

### S03 — Home / welcome
1. **Start page.** Large "Open file" and drop zone on the left; recent files as a detailed list (name, path, last opened, pages) on the right; quick actions row (Combine, OCR, Create from images).
2. **Dashboard of cards.** Recent documents as thumbnail cards in a grid; a "Popular tools" strip linking into the Tools hub; drop anywhere.
3. **Library workspace.** A file-manager-like view: left filter list (Recent, Opened this week, Needs OCR, Password-protected), centre table/grid toggle, right preview inspector with metadata and "Open in Read/Review/Organize".
- **States:** first run (no recents), file moved/missing (offer locate/remove), very long lists.
- **Trade-offs:** 1 simplest; 2 most visual but thumbnails cost generation time and may show sensitive content (needs a "hide previews" setting); 3 most powerful and prepares for post-1.0 collections, but heavier.

### S04 — PDF document reader
1. **Toolbar-driven reader.** View controls on the ribbon View tab and the status bar (zoom, mode, rotate). Page number box in the status bar. Presentation mode from View tab.
2. **Chrome-light reader.** Only floating page controls (‹ page ›, zoom, fit, full screen) that fade when idle; reading-mode toggle hides the top bar entirely; view options in an overflow menu.
3. **Read workspace with reading column.** Optional "focus column" mode (page centred, side margins dimmed), reading progress line along the right edge with outline markers, quick-jump popover (Ctrl/⌘ + G) showing outline and page thumbnails together.
- **States:** loading first page, progressive rendering, password required, damaged file (with "try repair" via qpdf), unsupported features banner (XFA, JavaScript ignored), very large document.
- **Accessibility:** text layer reachable by screen readers; page landmarks; zoom via keyboard; high-contrast page option (invert/sepia) as a view setting.

### S05 — Navigation and thumbnail sidebar
1. **Tabbed left pane.** Vertical icon strip (Thumbnails, Outline, Attachments, Layers, Comments); one panel open at a time; resizable.
2. **Single toggle drawer.** One drawer with a segmented control at the top (Pages | Outline | Files); closes automatically on small windows.
3. **Combined navigator.** Outline tree with page thumbnails inline under each heading; filter box filters both; attachments and layers live in the right inspector instead.
- **States:** no outline ("This document has no outline"), 1,000+ pages (virtualised), scanned pages badge, attachments flagged as untrusted (never auto-open).
- **Trade-offs:** 1 familiar and scalable; 2 simplest; 3 strongest for long structured documents but complex to make accessible (tree + grid).

### S06 — Toolbar and command system
1. **Ribbon + menu bar + context menus.** Every command has a home tab; KeyTips (Alt sequences on Windows) shown on Alt; full menu bar on macOS.
2. **Tools hub + command palette + contextual toolbar.** Ctrl/⌘ + K palette with fuzzy search of every command and recent commands; hub cards grouped by task; small contextual toolbar per tool.
3. **Rail + floating selection toolbar + palette.** Workspace-specific toolbars, floating mini-toolbar near selection, palette for everything; customisable quick-access set in each workspace.
- **Must exist in all three:** every command reachable by keyboard; disabled commands explain why (tooltip and accessible description); native macOS menu bar with standard menus (App, File, Edit, View, Window, Help).
- **Trade-offs:** 1 most discoverable; 2 most scalable; 3 fastest for experts but the floating toolbar needs a keyboard way to reach it (e.g. Ctrl/⌘ + . ).

### S07 — Annotation and commenting
1. **Comment tab + comments pane.** Ribbon Comment tab with all markup tools; left pane "Comments" list with filters (type, author, page, status); properties in right inspector.
2. **Comment tool mode.** Enter "Comment" from Tools; contextual toolbar with markup tools; right panel switches between "Style" and "All comments"; Done exits.
3. **Review workspace.** Document left, threaded comment stream right (like a chat column aligned to page position); floating toolbar on text selection (highlight, underline, strike, comment); filters at top of stream.
- **States:** no comments; many comments on one page; annotation from another app with unsupported type (shown read-only); flatten confirmation (irreversible on the output file).
- **Trade-offs:** 1 consistent with A; 2 clear start/finish; 3 best for reviewing long documents with discussion, largest layout change.

### S08 — PDF editing workspace
1. **Edit tab.** Ribbon tools: Add text, Add image, Shape, Select object; text formatting group (font, size, colour, script hint for Bengali); inspector for position/size; overlay tools in a separate, explicitly labelled "Cover/overlay" group.
2. **Edit tool mode.** Contextual toolbar with Add text / Image / Shape; right panel with formatting; prominent notice "Editing existing text isn't available yet" when the user clicks existing text, with alternatives (add text, cover with overlay — labelled not secure).
3. **Edit workspace with object layers.** Canvas + right "Objects on this page" list (added objects, images) with lock/hide/order; floating format bar at the selected object; snapping guides.
- **Must exist in all three:** accurate labels for the four editing categories (add, overlay, existing-object edit, reconstruct); undo/redo; save-a-copy default; Bengali font choice and preview.
- **Trade-offs:** 1 most familiar; 2 clearest about limits; 3 most precise but heaviest.

### S09 — Page management (organize)
1. **Pages tab over the normal view.** Ribbon Pages tab acts on pages selected in the thumbnail pane (insert, delete, rotate, extract, replace, crop, headers/footers, numbers, watermark).
2. **Organize tool page.** Opening the tool replaces the reader with a responsive page grid; actions in a contextual toolbar; insert points shown between pages on hover/focus; Done applies.
3. **Organize workspace with split view.** Large page grid left, selected-page preview right; drag pages from another open document's strip at the bottom to insert; multi-select with range selection.
- **States:** 1,000+ pages (virtualised grid, zoom slider), undoable operations list, signature invalidation warning.
- **Accessibility:** reordering must work without drag (Move up/down/to position… commands, Alt+arrow keys), with live-region announcements.

### S10 — Combine and split files
1. **Dialogs.** "Combine files" dialog with file list (add, remove, reorder, page ranges per file), output options; "Split" dialog with method tabs (by ranges, every N pages, by top-level bookmarks, by size).
2. **Dedicated tool pages.** Full-page Combine tool with large file cards and drag reordering, then a summary step; Split tool with a visual page strip where cut lines are placed.
3. **Organize workspace integration.** Combine by dragging other documents into the page grid; split by placing dividers between pages in the grid and choosing "Save parts".
- **Trade-offs:** 1 compact and predictable; 2 most guided; 3 most direct but less discoverable for first-time users.

### S11 — Search and advanced search
1. **Find bar + advanced dialog.** Ctrl/⌘ + F opens an inline find bar (next/previous, count, options); "Advanced search" opens a dialog with results list (with context snippets) docked in the left pane.
2. **Search panel.** Search field in the top bar; results open in the right panel grouped by page with snippets and filters (match case, whole word, include comments); hits highlighted on page and in scrollbar.
3. **Search workspace mode.** Full-width results view across all open documents with filters, then "Open at result"; inline find bar remains for quick search.
- **States:** no results; results in scanned pages unavailable → "These N pages have no text. Recognise text?" (links to OCR); searching very large documents (progress).

### S12 — OCR
1. **OCR dialog.** Tools tab → "Recognise text" dialog: languages (English, Bengali, both), page range, output (searchable PDF / text), quality; progress in status bar; review afterwards in a "Recognised text" pane.
2. **OCR tool mode.** Contextual toolbar + right panel for settings; Start runs as background job; review mode highlights low-confidence words on the page with a correction field.
3. **Process workspace.** Queue-style view: pages as rows with status, confidence bars and language; side-by-side image and recognised text for correction.
- **Must exist in all three:** offline notice; cancel; per-page progress; confidence display; original scan preserved; language-pack management link.

### S13 — Forms
1. **Forms ribbon tab + field list pane.** Highlight fields toggle, field list in the left pane, Clear/Import/Export data in ribbon.
2. **Automatic form bar.** When a form is detected, a bar appears ("This document has a form — Highlight fields · Next field · Clear"); Tab moves through fields; no separate mode.
3. **Form fill inspector.** Right inspector lists all fields as a form (labels and inputs) synced with the page; good for long forms and accessibility.
- **States:** required fields, validation errors, read-only fields, XFA detected ("not supported — view only"), signature fields (link to S16).

### S14 — Security: password and encryption
1. **Protect tab + Security dialog.** Ribbon Protect tab; "Security properties" dialog with encryption, permissions, and Add/Remove password.
2. **Protect tool page.** Card-based tool: "Add password", "Remove password", "Restrict editing/printing", each with a short guided flow and warnings.
3. **Protect workspace with checklist inspector.** Right inspector shows a document "security status" checklist (encryption, permissions, signatures, metadata, hidden content) with actions next to each line.
- **Password prompt (all):** masked input, show-password toggle, caps-lock warning, never stored; error after wrong password without revealing details.
- **Warnings (all):** changing protection invalidates signatures; permission flags are not real security.

### S15 — Redaction
1. **Protect tab → Redact group.** Mark area, mark text, mark search results; marks listed in the left pane; "Apply redactions" opens a confirmation dialog then a verification report.
2. **Redact tool mode with stepper.** Three steps in the contextual bar: **Mark → Review → Apply & verify**; cannot skip review; output always a new file.
3. **Protect workspace redaction review.** Split view: original (with marks) and preview of the redacted output side by side; checklist of what will be removed (text, images, annotations, metadata, hidden layers).
- **Must exist in all three:** explicit statement that covering is not redaction; signature invalidation warning; verification report after saving (text extraction check passed/failed); original unchanged.

### S16 — Signatures
1. **Signature panel in left pane + banner.** A banner on open ("Signed by … — signature details"); left pane lists signatures with status icons; details dialog with the five separate checks (integrity, trust, validity, timestamp, changes after signing).
2. **Signature tool card.** "Check signatures" and "Add visual signature" tool cards; verification opens in the right panel as a report.
3. **Protect workspace signature inspector.** Each signature shown as an expandable card in the inspector, with a timeline of document revisions.
- **Visual signature (all):** draw, type or image; placed as an annotation; permanently labelled in the UI as "Visual signature — not a digital signature".
- **Never** show a single "valid" badge when trust cannot be established.

### S17 — Document properties and metadata
1. **Tabbed properties dialog.** Tabs: Description, Security, Fonts, Capabilities, Advanced.
2. **Properties side panel.** Read-only summary in the right panel with "Edit" for metadata fields; sections collapsible.
3. **Inspector "Document" tab.** Always available in any workspace; includes "Remove hidden information/metadata" action.
- **States:** missing metadata, non-embedded fonts warning, detected capabilities (forms, signatures, attachments, JavaScript ignored, XFA).

### S18 — Export and conversion
1. **Export/Convert dialogs from the File menu and Tools tab.** One dialog per format with options.
2. **Convert tool page.** Choose target (Images, Text, Office, PDF from images) as large cards; office card shows "Requires LibreOffice — not found" with an explanation and link, or "LibreOffice found" when present.
3. **Process workspace.** Drag files in, pick a recipe (e.g. "Images → PDF", "PDF → PNG at 300 dpi"), outputs appear in a results list; also hosts basic optimisation.
- **States:** LibreOffice not found / found / failed; fidelity warning for office conversion; large batch progress.

### S19 — Print and print preview
1. **Classic print dialog.** Preview on the left, options on the right (printer, copies, range, scaling, orientation, annotations).
2. **Full-window print preview.** Print preview replaces the document view; options in a right panel; page-by-page preview with zoom.
3. **Stepped print sheet.** Compact sheet: choose printer and range first, then expandable "Layout" and "Content" sections; preview thumbnail strip.
- **Note:** final behaviour depends on the native print module (Phase 5); designs must allow handing off to the system dialog on macOS.

### S20 — Settings and preferences
1. **Classic preferences window.** Left category list, right form; OK/Cancel/Apply.
2. **Settings page with search.** Opens in a tab; search box filters all settings; changes apply instantly.
3. **Settings as inspector sections.** Global settings in the rail's ⚙ workspace, with per-workspace settings reachable from each workspace's inspector.
- **Required sections (all):** General, Appearance (theme, density), Language, Reading, Editing, OCR languages, **Privacy & network activity** (lists every network feature and its state), Storage & history (clear cache, thumbnails, history), Updates, Keyboard shortcuts, Advanced.

### S21 — Update management
1. **Dialog-based.** Help → Check for updates opens a dialog with status, release notes, Download & install, progress, Restart.
2. **Non-blocking notification + update panel.** Small badge on the overflow menu and a toast; Settings → Updates panel holds notes, progress, history.
3. **Rail badge + update inspector.** Badge on the rail's ⚙ icon; inspector shows notes and a "Install on next restart" option.
- **States (all):** checks disabled (manual check still possible), up to date, available, downloading, verifying signature, ready to restart, verification failed (fail closed, explain), network error. macOS: note that the update keeps the same ad-hoc-signed status.

### S22 — Help, about and licences
1. **Help menu with separate windows.** About dialog; licences window with searchable list and full texts; shortcut reference dialog.
2. **Help centre page.** Opens in a tab: Getting started, Shortcuts, Privacy, Licences, About — all sections in one place with search.
3. **Help inspector + about page.** Contextual help in the inspector for the current workspace; About/licences as a page in the ⚙ workspace.
- **About (all):** version, build date, platform and architecture, signing status (for macOS "ad-hoc signed — not notarized by Apple"), licence (MIT), copyright holder (placeholder until confirmed), link to source.
- **Licences (all):** every third-party component with licence name and full text, including PDFium's bundled components and FreeType acknowledgement.

### S23 — Background tasks and notifications
1. **Status-bar job indicator + jobs popover.** Progress in the status bar; click for a list with cancel/open.
2. **Toasts + tasks panel.** Toasts for start/finish/error; a Tasks panel from the top bar lists all jobs.
3. **Rail jobs badge + jobs inspector.** Rail footer shows active job count; inspector lists jobs; finished jobs offer "Show in folder / Open".
- **Accessibility:** progress announced politely; errors announced assertively; toasts never the only place an error appears.

### S24 — Errors, warnings and recovery
1. **Modal dialogs.** Standard dialogs with title, explanation, details expander, and clear actions.
2. **Inline banners first.** Non-blocking banners above the document for recoverable issues; dialogs only for destructive or blocking cases.
3. **Status cards in the inspector.** Issues collected in an "Issues" section with actions; blocking cases still modal.
- **Cases (all):** save failed (disk full, locked, permission), output validation failed (source untouched), signature will be invalidated, unsupported content may be lost, helper process restarted, crash recovery on next start ("Restore unsaved changes from <time>?").

---

## 4. Design system plan

Established in Phase 0.5 alongside the chosen direction. Deliverables:

| Area | Plan |
|---|---|
| Colour | Neutral scale, one accent, semantic colours (success, warning, danger, info), annotation colour set; light and dark themes; contrast checked to WCAG 2.2 AA. Page canvas background separate from UI theme. |
| Typography | Latin: OS UI fonts (Segoe UI Variable on Windows, SF Pro on macOS) — not bundled. Bengali: candidates Noto Sans Bengali, Hind Siliguri, Anek Bangla (all SIL OFL); chosen by legibility at small sizes and matching x-height. Type scale for UI and for document annotations. Bengali line height tested separately. |
| Spacing and sizing | 4 px base grid; two densities (comfortable, compact) if direction A or C is chosen; minimum target size 24 × 24 px (WCAG 2.2), 32 px preferred for toolbars. |
| Icons | Lucide (ISC) as candidate; custom icons only where Lucide lacks a PDF-specific concept (redact, OCR, page insert); one stroke weight; never Adobe-like iconography. |
| Controls | Buttons (primary, secondary, ghost, danger), icon buttons, toggle buttons, split buttons, segmented controls, menus, combo boxes, sliders, steppers. |
| Forms | Text fields, password field, number fields with units, checkboxes, radios, switches, validation messaging. |
| Overlays | Dialogs, sheets, popovers, tooltips, toasts, banners, context menus. |
| Panels | Sidebar, inspector, tab bar, ribbon/contextual toolbar/rail (depending on direction), status bar. |
| PDF workspace | Page shadows and gaps, selection colours, focus outlines on page objects, annotation handles, search hit colours, redaction mark style (distinct from black boxes), scanned-page badge. |
| Motion | Short, functional transitions; respects "reduce motion". |
| Localization | English and Bengali strings. Bengali is the default UI language when the OS locale is Bengali; English stays fully supported; language selectable in onboarding (S02) and Settings (S20). Mockups test Bengali typography, line height, labels, menus, buttons, tabs and ~30 % longer strings, with a Bengali digits option. |

### 4.1 Accessible primitives evaluation (decision D14)

Presented with the mockups, not adopted yet.

| Criterion | Radix UI Primitives | React Aria (Components) |
|---|---|---|
| Licence | MIT | Apache-2.0 |
| Use from plain JavaScript | Yes | Yes (written in TypeScript but usable from JS) |
| Styling with Tailwind | Unstyled, data-attributes | Unstyled, render props/data-attributes |
| Coverage relevant to Ph Reader | Menus, dialogs, popovers, tabs, toolbar, tooltip, sliders | Same, plus grid list/tree, drag and drop, virtualiser, toolbar, color picker, extensive i18n |
| Fit by direction | Good for A and B | Strong for C and for page grids/outline trees in all directions |
| To verify | Current maintenance pace and release cadence | Bundle size; Bengali locale behaviour |

---

## 5. Accessibility and keyboard plan (all directions)

- Target (approved): WCAG 2.2 AA for the application UI.
- Full keyboard operation; visible focus; F6 region cycling; Escape closes the innermost layer.
- Screen-reader names for every control; modes and workspace changes announced.
- Drag-only actions always have a keyboard and menu equivalent.
- Shortcut set follows platform conventions (Ctrl on Windows, ⌘ on macOS); conflicts with OS shortcuts avoided; shortcut reference in S22.
- High contrast: Windows contrast themes (forced colours) and macOS "Increase contrast" are respected; a high-contrast mockup is produced for S01, S04 and S07 in each direction.
- Reduced motion: all transitions have a no-motion variant; nothing essential is conveyed by animation.
- Respects system text size where possible; layouts checked at 200 % zoom.

---

## 6. Proposed presentation process

| Batch | Screens | What the owner receives |
|---|---|---|
| 1 | S01 shell, S03 Home, S04 Reader, S05 Navigation, S06 Command system | 3 alternatives each, light and dark, at Compact and Standard sizes, plus the direction comparison |
| 2 | S07 Annotation, S08 Editing, S09 Pages, S10 Combine/split, S11 Search | Same |
| 3 | S12 OCR, S13 Forms, S14 Security, S15 Redaction, S16 Signatures | Same |
| 4 | S02 First run, S17 Properties, S18 Export, S19 Print, S20 Settings, S21 Updates, S22 Help/licences, S23 Tasks, S24 Errors | Same |
| 5 | Design system and accessible-primitives recommendation | Tokens, components, specimens in both themes and both scripts |
| 6 | Final complete design | Revised chosen alternatives for all screens + design system, for explicit approval |

Owner feedback after each batch. Approval of one screen does not approve others.

**Mockup format (approved):** static, non-functional visual mockups delivered as **PNG and SVG exports**. Static HTML/CSS may be used as a source to keep mockups consistent, but with **no JavaScript, no React, no application code and no functional prototype**. All mockup sources live under `docs/phase-0.5/mockups/`, outside any application source directory. Each batch adds a short index page listing every screen, alternative, theme and size.

---

## 7. Approval gate

Mockup production (batch 1) starts only after the owner explicitly approves this design plan and the corrected documentation in PR #1 is approved and merged.
