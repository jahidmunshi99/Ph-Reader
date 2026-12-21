# S01 — Main application window and shell (Batch 1)

Status: **for owner review**. Not an approved design. Magenta numbered labels in the S01 mockups are review annotations, not part of the UI.

Each alternative is shown with one document open, light and dark, at Compact (1280 × 720) and Standard (1440 × 900), with Windows 11 window chrome. Each alternative also has a macOS frame (light and dark, Standard) that shows the traffic-light controls and the native menu bar.

---

## Alternative A — Ribbon shell

Files: [`A-ribbon-workspace/`](A-ribbon-workspace/)

**Concept.** One persistent workspace. Every command has a home on a tabbed ribbon (File, Home, Comment, Edit, Pages, Forms, Protect, Tools, View). A pane-tab strip and navigation pane sit on the left, a Properties inspector on the right, and a status bar at the bottom.

**Hierarchy (top to bottom, left to right)**
1. Title bar: app icon, quick access (Save, Undo, Redo), document title, caption buttons.
2. Document tabs: Home tab first (icon only), then documents. An unsaved document shows a dot instead of ×.
3. Ribbon tabs. The **File** tab opens the File menu (S06). A "Find in document" box sits on the right of this row.
4. Ribbon commands in labelled groups (File, Tools, Zoom, Navigate, Markup, Pages, Find). The ^ button collapses the ribbon to tab names only.
5. Pane-tab strip: Thumbnails, Outline, Attachments, Layers, Comments, Search.
6. Navigation pane (one panel at a time, resizable).
7. Page canvas.
8. Properties inspector (Document summary, detected content, current selection).
9. Status bar: page box, view mode, job/ready state, layout buttons, zoom slider.

**Window sizes.** Standard shows large ribbon buttons with group labels and an open inspector. At Compact the ribbon drops group labels and uses two rows of small commands (62 px instead of 92 px), and the inspector collapses to a 34 px icon strip. At the 960 × 600 minimum (Batch 6) the ribbon collapses to tab names only and both side panels become overlays.

**Platform.** On Windows, File is a ribbon tab and Alt shows KeyTips. On macOS the File tab is removed because File, Edit, View, Document, Window and Help live in the native menu bar. The quick-access icons sit after the traffic lights.

**Accessibility.** Landmarks: banner (title bar and tabs), toolbar (ribbon), navigation (pane), main (canvas), complementary (inspector), status bar as a status region. F6 cycles through these regions. The ribbon is a tab list followed by toolbars, so arrow keys move inside a group and Tab moves between groups. All text meets 4.5:1 (see the contrast table in the [index](../README.md#contrast-check)).

**Trade-offs.** This alternative is the most predictable and every command is visible. It also uses the most vertical space: 188 px of chrome above the page at Standard.

---

## Alternative B — Minimal shell (Tool hub + contextual toolbar)

Files: [`B-tool-hub/`](B-tool-hub/)

**Concept.** A calm reading window. One slim top bar holds the document tabs, search, the **Tools** button and the ⋯ overflow menu. Commands appear only when a tool is open. The S01 frame shows the Comment tool open, so that every shell region is visible.

**Hierarchy**
1. Top bar: app menu, tabs (pill style), search (Ctrl+F), Tools, ⋯, caption buttons. The title bar and tab row are merged.
2. Contextual toolbar, shown only inside a tool: the tool name chip, the tool's commands, Undo and Redo, then **Cancel** and **Done** on the right.
3. Drawer (toggle) with a segmented control: Pages | Outline | Files.
4. Page canvas.
5. **Quick tools** strip (customisable): Highlight, Comment, Draw, Add text and ⋯ to customise. It is always available for frequent actions without opening the hub, and it comes from the [Acrobat workflow map](../../../research/ACROBAT_WORKFLOW_MAP.md).
6. Floating page controls: drawer toggle, previous/next, page box, zoom, fit, view options, full screen. They fade when idle and return on mouse move or focus.
7. Tool panel on the right: the tool's options and a list of all comments.

**Window sizes.** Standard docks the drawer next to the canvas. At Compact the S01 frame hides the drawer and the tool panel narrows to 260 px. When the drawer opens at Compact it is an overlay (see S05-B compact).

**Platform.** On macOS the traffic lights sit at the left of the same top bar, and the app menu (≡) duplicates the native menu bar for discoverability.

**Accessibility.** Entering a tool is announced ("Comment tool. Toolbar has 7 tools. Press Escape or Done to exit."). Escape acts as Cancel only if nothing has changed. Otherwise it asks. Floating controls never fade while they have keyboard focus, and they are reachable with F6.

**Trade-offs.** This alternative gives the page the most room (96 px of chrome with a tool open, 48 px when reading). Reaching a command takes one extra step, and users must understand modes.

---

## Alternative C — Rail shell (Workspace rail + inspectors)

Files: [`C-workspace-rail/`](C-workspace-rail/)

**Concept.** A vertical activity rail switches between workspaces: Library, Read, Review, Edit, Organize, Protect and Process. Each workspace has its own toolbar and layout. The rail stays dark in both themes, which gives this direction its strong "tool" identity.

**Hierarchy**
0. **☰ Menu** at the left of the tab row, with File, Edit and View commands. Its contents are identical to A's File menu. It comes from the [Acrobat workflow map](../../../research/ACROBAT_WORKFLOW_MAP.md).
1. Workspace rail with icons and labels (Ctrl/⌘+1…7). The footer holds Jobs (with a count badge), Settings (with an update dot) and Help. These replace the status bar.
2. Document tabs (shared across workspaces).
3. Command palette chip (Ctrl/⌘+K).
4. Workspace toolbar: the workspace name, then that workspace's tools (here: Hand/Select, zoom, layout, Focus column, rotate), the page box, Customize (pencil) and the inspector toggle.
5. Canvas (its layout depends on the workspace).
6. Inspector with tabs Document | Page | Selection. In Read, the Document tab includes "Next steps" shortcuts into other workspaces.

**Window sizes.** At Standard the inspector is 300 px. At Compact it collapses to an icon strip. The rail keeps its labels at both sizes and drops them only at the 960 × 600 minimum.

**Platform.** On macOS the top bar spans the full width with the traffic lights, and the rail starts below it. Workspace switching uses ⌘1…7.

**Accessibility.** The rail is a vertical tab list (arrow keys move, Enter activates), and a workspace change is announced. The inspector tabs are a tab list. F6 order: rail → tabs → workspace toolbar → canvas → inspector.

**Trade-offs.** This alternative is the most efficient for frequent users and has the most room for post-1.0 workspaces. It has the most layouts to design and the steepest learning curve.

---

## States covered elsewhere in Batch 1

- No document open: see S03 (all directions), including the first-run state.
- Password required: see S04 state frames.
- Many tabs, narrow window and full screen are described here and will be drawn with the 960 × 600 frames in Batch 6.
