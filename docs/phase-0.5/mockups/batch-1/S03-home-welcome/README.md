# S03 — Home / welcome (Batch 1)

Status: **for owner review**. Not an approved design.

Frames: light and dark at Compact and Standard for each alternative, plus a **Bengali** frame (light, Standard) and a **first-run / empty** state frame (light, Compact).

Shared content: eight recent files, including a password-protected file (lock icon), a scanned file that needs OCR, and a **moved or deleted** file with Locate… and Remove actions. Recent history stays on the device. The first-run frame says so, and history can be turned off in Settings (S20).

---

## Alternative A — Start page (Ribbon Workspace)

Files: [`A-ribbon-workspace/`](A-ribbon-workspace/)

**Layout.** The ribbon stays visible. Commands that need a document are disabled and greyed, and Open stays active. Below it there are two cards:
- **Start** (left): a drop zone with an **Open file…** button (Ctrl+O), then Quick actions that use the shared task names: Organize pages, Recognise text, Convert.
- **Recent files** (right): a sortable detail table (Name, Location, Last opened, Pages) with a filter box. The first row is pinned.

**Interaction.** Double-click or Enter opens a file. The missing-file row shows Locate… and Remove inline instead of failing on open. Sorting is by column header.

**States.** First run: the table is replaced by "No recent files yet" with a privacy note. Very long list: the table scrolls and the filter narrows it. Missing file: a red row tint, message and actions.

**Accessibility.** The table is a grid with column headers. Disabled ribbon commands explain why on hover and focus ("Open a document to use Save"). The drop zone has the same action as its button, so drag and drop is never required.

---

## Alternative B — Dashboard of cards (Tool hub)

Files: [`B-tool-hub/`](B-tool-hub/)

**Layout.** A greeting and **Open file…** on the right, then a **Popular tools** strip in the shared task order (Comment, Edit, Organize pages, Fill forms, Protect, Recognise text, Convert; five at Compact) with **All tools →**, then a **Recent** grid of thumbnail cards. The whole window is a drop target.

**Interaction.** Selecting a tool card opens that tool, which asks for a file first. The search box on Home searches both files and tools (Ctrl+K). The "Previews on" switch hides thumbnails for privacy. The List button switches to a list view.

**States.** Protected files never show a preview ("No preview: protected"). Missing files show a warning and Locate…. First run shows an empty, dashed area with a privacy note about previews.

**Accessibility.** The cards are a grid of buttons with full accessible names, for example "Annual-Report-2026.pdf, opened today 10:12, 48 pages". Thumbnails are decorative. The preview switch is a real switch control.

**Trade-offs.** This is the most visual alternative. Thumbnails take time to generate and may show sensitive content, which is why the switch exists.

---

## Alternative C — Library workspace (Workspace rail)

Files: [`C-workspace-rail/`](C-workspace-rail/)

**Layout.** The rail shows **Library** as active. Three columns:
- **Views** (left): All recent, Opened this week, Pinned, Needs OCR, Password-protected (with counts), then **Locations** grouped by folder, including an offline drive.
- **File table** (centre) with status chips (Password-protected, Needs OCR, Missing). A list/grid toggle and a search box are in the workspace toolbar.
- **Preview inspector** (right): thumbnail, metadata, **Open in: Read / Review / Organize**, and Show in folder · Pin · Remove from list.

**Interaction.** Selecting a file updates the inspector. Choosing "Open in Organize" opens the file directly in that workspace. Filters combine with search.

**States.** First run: an empty library with Open file… and a hint to use the rail. Offline location: shown as "Archive (offline)", so files there show as missing until the drive returns.

**Accessibility.** Views is a list box, the table is a grid, and the inspector is a complementary region. All three are reachable with F6.

**Trade-offs.** This is the most powerful alternative and prepares for post-1.0 collections. It is heavier than a simple start page for people who only read.

---

## Bengali notes (all alternatives)

The Bengali frames use Noto Sans Bengali for UI text, with Bengali digits for dates, counts and page numbers. Bengali labels are about 15–30 % wider (for example "সাম্প্রতিক ফাইল", "পাসওয়ার্ড-সুরক্ষিত"). Every layout keeps its structure, and no label is cut at Standard size. File paths keep their own script.
