# S06 — Toolbar and command system (Batch 1)

Status: **for owner review**. Not an approved design.

Frames: light and dark at Compact and Standard for each alternative's main command surface, plus a second command surface for each alternative (light and dark, Standard):
- A: the **File menu**
- B: the **Tools hub**
- C: the **command palette scoped to a workspace**

## Rules that all three follow

- Every command is reachable by keyboard.
- Disabled commands always say why (tooltip and accessible description). Each frame shows one example.
- On macOS, the native menu bar (App, File, Edit, View, Document, Window, Help) lists every command, whichever direction is chosen.
- Shortcuts follow the platform: Ctrl on Windows, ⌘ on macOS.

---

## Alternative A — Ribbon + menu + context menus

Files: [`A-ribbon-workspace/`](A-ribbon-workspace/)

**Main frame.** KeyTips are shown after **Alt, H**, with a letter on every Home-tab command. An information bar explains that Esc goes back one level. A **context menu** on selected text offers Copy, Highlight, Underline, Add comment, Search for "compliance", a disabled **Mark for redaction** with its tooltip ("Redaction needs Protect → Redact (Alt, R, D)") and Properties…. Shortcuts are aligned on the right.

**File menu frame.** Alt, F opens a two-column File menu: commands with access-key underlines and shortcuts on the left, Recent files with pin buttons on the right. This is deliberately a menu, not a full-window "backstage" page. On macOS these commands live in the native File menu.

**Accessibility.** KeyTips work alongside the normal Tab and arrow-key navigation. They are never the only way to reach a command. The context menu also opens with Shift+F10 or the Menu key.

---

## Alternative B — Tools hub + command palette + contextual toolbar

Files: [`B-tool-hub/`](B-tool-hub/)

**Main frame.** The **command palette** (Ctrl/⌘+K) runs a fuzzy search for "rot". Results are grouped as Best match (Rotate pages…), View commands, Tools (Open Organize pages tool), **Unavailable** (Remove protection…, "this document is not password-protected") and Recent commands. Each row shows its category and shortcut. The footer explains the keys.

**Tools hub frame.** The Tools button opens the hub: a search field (focused), recent tools as chips, and tool cards in the shared task order, numbered 1–7 (Comment, Edit, Organize pages, Fill forms, Protect, Recognise text, Convert), each with its main tool and one related tool. The Convert card notes that Office conversion uses LibreOffice if it is installed.

**Contextual toolbar.** Shown in S01-B: it appears only inside a tool and always ends with Cancel and Done.

**Accessibility.** The palette is a combobox with a grouped list box. Results are announced with their category and shortcut, and unavailable items are announced with their reason. The hub is a dialog whose cards are buttons in a grid.

---

## Alternative C — Rail + floating selection toolbar + palette

Files: [`C-workspace-rail/`](C-workspace-rail/)

**Main frame.** Selecting text shows a **floating selection toolbar** (Highlight, Underline, Strike, Comment, Copy, More) above the selection. A tooltip explains that **Ctrl/⌘+.** moves focus to the toolbar, arrow keys move between buttons, and Esc returns to the text. The workspace toolbar holds a customisable **quick-access set** (Highlight, Comment, Export), and the **Quick access in Read** popover shows how to pin and reorder (drag or Alt+↑/↓). The inspector's **Selection** tab repeats every selection action with its shortcut, so nothing depends on the floating toolbar.

**Palette frame.** The palette is **scoped to the current workspace** (a "Read ×" chip that Backspace removes). Commands from other workspaces show which workspace they open ("Organize · Ctrl+5") and switch workspace before they run. An unavailable item shows its reason. "Go to" results include headings.

**Accessibility.** The floating toolbar never takes focus by itself and never covers the selection it acts on. It has a keyboard route (Ctrl/⌘+.) and an inspector equivalent. The inspector equivalent is the safety net that the design plan asks for.

---

## Shortcut baseline used in the mockups (to be finalised in S22)

| Action | Windows | macOS |
|---|---|---|
| Open | Ctrl+O | ⌘O |
| Find | Ctrl+F | ⌘F |
| Command palette (B, C) | Ctrl+K | ⌘K |
| Go to page / quick jump | Ctrl+G | ⌘G |
| Rotate view | Ctrl+] / Ctrl+[ | ⌘] / ⌘[ |
| Rotate pages | Ctrl+Shift+R | ⇧⌘R |
| Switch workspace (C) | Ctrl+1…7 | ⌘1…7 |
| Focus selection toolbar (C) | Ctrl+. | ⌘. |
| Presentation | F5 | ⇧⌘P |
