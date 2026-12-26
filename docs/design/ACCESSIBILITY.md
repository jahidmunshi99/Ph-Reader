# Accessibility and keyboard

- **Status:** approved by the owner on 2026-12-22 ([decision 0004](../decisions/0004-final-design-approval.md)). The blue accent was approved the same day.

Target: WCAG 2.2 AA for the app's own interface. Colour contrast is calculated in the [design system](DESIGN_SYSTEM.md#contrast-calculated). The automatic tests check the built parts with axe, the keyboard and F6. The owner heard the menus, the rail and Settings read properly by NVDA on 2026-12-23. VoiceOver is still to be tested; the rest is a rule, not a test result.

## Rules

- Everything works with the keyboard. Dragging always has a menu or key instead.
- F6 and Shift+F6 move between: menu bar, tabs, toolbar, banner, left side, page, panel, list of tools.
- Alt or F10 goes to the menu bar and back. While Alt is held, the left and right arrows also go there.
- Esc closes only the top layer. Focus goes into a dialog and returns to where it was.
- The focus ring is always visible and never hidden behind a banner or bar.
- Changing workspace, results of a search, job progress and errors are spoken without moving focus.
- Shortcuts never use a single letter alone.
- Text can grow to 200 %. Targets are at least 24 × 24 px.
- Time limits: notifications with an action stay until closed.
- The headings and thumbnails tree must pass a test with NVDA and VoiceOver. If it does not, it becomes two lists.
- Text in another language is marked with its language so that the right voice reads it.

## Shortcuts

On macOS ⌘ replaces Ctrl and ⌥ replaces Alt, unless the system already uses the key.

| Key | Action | Key | Action |
|---|---|---|---|
| Ctrl+O | Open | Ctrl+K | Command palette |
| Ctrl+S | Save | Ctrl+F | Find in document |
| Ctrl+P | Print | Ctrl+G | Go to page or heading |
| Ctrl+D | Properties | Ctrl+1 to 7 | Workspaces |
| Ctrl+Z, Ctrl+Y | Undo, redo | F6 | Next region |
| Ctrl+Shift+H | Highlight | Ctrl+. | Focus the floating toolbar |
| Ctrl+Shift+N | Sticky note | Ctrl+, | Settings |
| Alt+Up, Alt+Down | Move pages | Ctrl+/ | Shortcut list |
| Ctrl+Plus, Ctrl+Minus | Zoom | F1 | Help |
| F11 | Full screen | Alt or F10 | Menu bar |
| F4 | Left side | Shift+F4 | List of tools |

In Review, a chosen mark moves with the arrow keys (Shift: 10 points), changes its size with Ctrl and the arrow keys, and goes away with Delete. Enter on the pages places the chosen tool in the middle of the view.

Words are chosen like this in every workspace, with the focus on the pages: Enter chooses the first word on the screen, Left and Right go to another word, Up and Down to another line, with Shift they choose more, and Esc lets go. The chosen words are an ordinary selection: Ctrl+C copies them, Ctrl+Shift+H highlights them, Ctrl+. goes to the toolbar beside them, and Enter marks them when a tool for words is in use. The page area tells screen readers about these keys. Only words of pages that are drawn can be reached; going on brings the next ones.

Conflicts with the systems, for example ⌘, and ⌘H on macOS, are checked in the hand test on a real Mac.
