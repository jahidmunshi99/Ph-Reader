# S20 — Settings and preferences (Batch 4)

**Owner's choice (2026-12-22): 2**

All three alternatives sit inside the hybrid shell. For owner review; not an approved design.

## 1 — Classic preferences dialog (`1-preferences-dialog/`)

- **Layout:** Categories on the left, form on the right, OK / Cancel / Apply.
- **Strength / cost:** Familiar, and changes can be cancelled. No search across all settings, and the document is covered.

## 2 — Settings page with search (`2-settings-page-search/`)

- **Layout:** Settings open in their own tab. One scrolling page, category list on the left, search across every setting, changes apply immediately.
- **Strength / cost:** Easiest to find a setting in, with room for explanations. No Cancel button.

## 3 — Settings inspector beside the document (`3-settings-inspector/`)

- **Layout:** Settings open as folding sections in the right inspector while the document stays visible and shows each change. Each workspace also has its own settings tab.
- **Strength / cost:** You see the effect at once. Narrow for shortcuts and long lists.

## Rules in every alternative

- All three contain the same 11 sections: General, Appearance, Language, Reading, Editing, OCR languages, Privacy and network, Storage and history, Updates, Keyboard shortcuts, Advanced.
- Privacy and network lists every feature that uses the network with its state. Update checks are shown **off**, because they are on only if the user agrees at first launch.
- Switches show a check mark and On/Off text, not colour alone.

## Extra frames

| Frame | Shows |
|---|---|
| `S20-1-dark-standard-state-shortcuts` | Keyboard shortcuts with a conflict |
| `S20-1-light-standard-bengali` | Bengali UI |
| `S20-1-light-standard-state-privacy-network` | Privacy and network: every feature that uses the network, and its state |
| `S20-2-hc-standard-high-contrast` | High contrast |
| `S20-2-light-standard-bengali` | Bengali UI |
| `S20-2-light-standard-state-privacy-network` | Privacy and network: every feature that uses the network, and its state |
| `S20-2-light-standard-state-search` | Search results across sections |
| `S20-3-dark-standard-state-privacy-network` | Privacy and network: every feature that uses the network, and its state |
| `S20-3-light-standard-bengali` | Bengali UI |
| `S20-3-light-standard-state-workspace-settings` | Reading settings inside the Read workspace |

## Accessibility and keyboard

Ctrl+, is proposed for Settings. Ctrl+F focuses settings search in 2. Changing the language does not move focus.

## macOS

Opens from Ph Reader › Settings… (⌘,). “Same as Windows” becomes “Same as macOS”.
