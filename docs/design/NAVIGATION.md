# Navigation

- **Status:** approved by the owner on 2026-12-22 ([decision 0004](../decisions/0004-final-design-approval.md)). The blue accent was approved the same day.

## Structure

| Part | Holds |
|---|---|
| Title bar | Logo, which goes to Home; file name; PhReader |
| Menu bar | File, Edit, View, Comment, Pages, Forms, Protect, Tools, Window, Help, and command search at the end. On macOS the menus are in the system menu bar |
| Tabs | Home and Tools, always there; then one tab for each document; Settings opens as a tab. Jobs and Settings are at the end of the row |
| List of tools (right) | Review, Edit, Organize, Combine files, Fill forms, Protect, Recognise text, and Export and convert, beside a document. Names while reading, icons beside the panels of a tool. Can be hidden |
| Toolbar | One for each workspace. Read has the tools for pages and zoom. The others begin with save, undo and redo, then their own tools, and end with Close, which goes back to Read |
| Left panel | Icons for the navigator (S05) and the attachments; in Organize the pages (S09) in place of the navigator. Can be hidden |
| Right panel | One panel about the document |

## Workspaces

| Key | Workspace | Screens |
|---|---|---|
| Ctrl+1 | Home | S02, S03 |
| Ctrl+2 | Read | S04, S05, S11, S13, S17 |
| Ctrl+3 | Review | S07 |
| Ctrl+4 | Edit | S08 |
| Ctrl+5 | Organize | S09, S10 |
| Ctrl+6 | Protect | S14, S15, S16 |
| Ctrl+7 | Process | S12, S18 |

Print (S19), updates (S21) and help (S22) are reached from the menus. Settings (S20) and Jobs (S23) are at the end of the tab row. Problems (S24) appear where they happen.

## Rules

1. Every command is in a menu and in the command palette. Toolbars and the floating toolbar are shortcuts to the same commands with the same names.
2. Workspaces change the toolbar and panels, never the document, zoom or page.
3. Opening a right panel replaces the one that was there. Closing it gives the space back to the page.
4. A dialog is for one task with a start and an end. A long job leaves the dialog and continues in Jobs.
5. Without a document, workspaces that need one say so and offer Open file.
6. Combine files is reached from Organize pages, the Tools page, All tools on Home and the Pages menu.
7. Keyboard: see [ACCESSIBILITY.md](ACCESSIBILITY.md).
