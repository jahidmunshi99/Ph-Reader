# S04 — PDF document reader (Batch 1)

Status: **for owner review**. Not an approved design.

Frames: light and dark at Compact and Standard for each alternative, plus a **Bengali** frame (light, Standard, Bengali document and UI) and a **password-required** state frame (dark, Compact) with a wrong-password error and a Caps Lock warning.

The page itself stays white in dark themes. Page colour (Normal / Sepia / Invert) is a separate view setting, as the design plan requires.

---

## Alternative A — Toolbar-driven reader (Ribbon)

Files: [`A-ribbon-workspace/`](A-ribbon-workspace/)

**Layout.** The **View** ribbon tab is open, with these groups: Page display (Single page, Continuous, Two pages), Zoom (zoom box, Fit width, Fit page, Zoom in), Rotate view (Left, Right), Show (Navigation pane, Properties pane, Status bar), Page colour (Normal, Sepia, Invert), and Present (Full screen, Presentation). The side panes are closed for reading. Only the pane-tab strip remains. The status bar holds the page box (focused in the mockup), view mode and zoom.

**Interaction.** Page box: type a number and press Enter. Ctrl+G focuses it. Zoom: Ctrl+plus/minus, the slider, or the zoom box. Rotate view changes only the view, not the file.

**Accessibility.** Each page is a region labelled "Page 3 of 48". The PDF.js text layer is exposed to screen readers. The page-colour options are a radio group.

---

## Alternative B — Chrome-light reader (Tool hub)

Files: [`B-tool-hub/`](B-tool-hub/)

**Layout.** Only the top bar and the **floating page controls** remain. The mockup shows the **View options** popover opened from the eye button: Layout (Single / Scroll / Two), Page colour, Rotate view, Presentation, Reading mode. A small hint explains that Reading mode (F11) hides the top bar too.

**Interaction.** The floating controls fade after a few seconds without input and return on mouse move, scroll or focus. Reading mode hides everything except the page. Esc exits it.

**Password state.** A centred card replaces the canvas, with a masked field, show-password button, error text, Caps Lock warning, and the note "Passwords are never stored".

**Accessibility.** Fading is disabled when "reduce motion" is set or a screen reader is running, so the controls simply stay visible. The popover is a dialog with a focus trap, and Esc returns focus to the eye button.

---

## Alternative C — Read workspace with focus column (Workspace rail)

Files: [`C-workspace-rail/`](C-workspace-rail/)

**Layout.** In the Read workspace, **Focus column** is on. The page sits in a lighter column and the side margins are dimmed. Along the right edge a **reading progress line** shows outline markers (ticks) and the current position ("2. Summary of findings · p. 3"). The **quick-jump popover** (Ctrl/⌘+G) combines heading search with page thumbnails.

**Interaction.** The quick-jump field accepts a page number or heading text. Arrow keys move through the results and Enter jumps. Clicking a marker on the progress line jumps to that heading.

**Password state.** The canvas shows an unlock panel, and the inspector already reports "Encrypted · AES-256".

**Accessibility.** The progress line is a slider ("Reading position, page 3 of 48, 6 %") and its markers are reachable with the arrow keys. Dimmed margins are decoration only. The quick-jump popover is a combobox with a list box.

---

## States to design in detail later (all alternatives)

Loading the first page (a skeleton page with a progress ring), progressive rendering, a damaged file ("This file is damaged. Try repair" using qpdf, keeping the original untouched), an unsupported-content banner (XFA or JavaScript ignored), and very large documents (virtualised pages). These follow the patterns shown here and are drawn in Batch 4 with S24 (errors).
