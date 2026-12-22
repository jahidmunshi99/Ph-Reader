# S22 — Help, about and licences (Batch 5)

**Owner's choice (2026-12-22): 1**

All three alternatives sit inside the hybrid shell. For owner review; not an approved design.

## 1 — Help menu and separate windows (`1-help-menu-windows/`)

- **Layout:** The Help menu leads to separate dialogs for About, licences and shortcuts.
- **Strength / cost:** Conventional and quick for one fact. Information is scattered, and there is no shared search.

## 2 — Help centre in a tab (`2-help-centre-tab/`)

- **Layout:** One Help tab with sections: Getting started, How to, Keyboard shortcuts, Privacy, Open-source licences, About. One search covers all of them. The layout matches the Settings page chosen in S20.
- **Strength / cost:** Everything in one place, with room for long licence texts. The document is out of sight while reading help.

## 3 — Help beside the document (`3-help-inspector/`)

- **Layout:** F1 opens a right-hand panel with help for the current workspace and buttons that do the step. About and licences are on their own page.
- **Strength / cost:** Most useful while working. Topics must be written for each workspace, and long texts are cramped.

## Rules in every alternative

- About shows version, build date, system, signing status, licence, copyright holder and source. The publisher and copyright names are placeholders until confirmed.
- Every bundled component is listed with its licence and full text, including PDFium's own components and the FreeType acknowledgement. The list in the mockups is illustrative; the release audit decides the final list.
- The shortcut list is view only, following the working assumption from Batch 4.
- Help texts are part of the app and work offline.

## Extra frames

| Frame | Shows |
|---|---|
| `S22-1-dark-standard-state-shortcuts` | Keyboard shortcuts, view only |
| `S22-1-light-standard-bengali` | Bengali UI |
| `S22-1-light-standard-state-help-menu` | Help menu open |
| `S22-1-light-standard-state-licences` | Component list with full licence text |
| `S22-1-light-standard-state-macos-about` | macOS: ad-hoc signed, not notarized by Apple |
| `S22-2-dark-standard-state-about` | About section |
| `S22-2-light-standard-bengali` | Bengali UI |
| `S22-2-light-standard-state-licences` | Component list with full licence text |
| `S22-2-light-standard-state-shortcuts` | Keyboard shortcuts, view only |
| `S22-3-dark-standard-state-shortcuts` | Keyboard shortcuts, view only |
| `S22-3-light-standard-bengali` | Bengali UI |
| `S22-3-light-standard-state-about-licences-page` | About and licences page |

## Accessibility and keyboard

F1 opens Help; Ctrl+/ is proposed for the shortcut list. Licence texts are selectable, readable by screen readers and can be scrolled with the keyboard.

## macOS

See `S22-1-light-standard-state-macos-about`. About sits in the Ph Reader menu.
