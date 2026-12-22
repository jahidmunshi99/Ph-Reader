# S13 — Forms (Batch 3)

**Owner's choice (2026-12-22): 1**, with the field list on the right. FDF/XFDF data import/export is after 1.0, so those buttons are not shown.

All three alternatives sit inside the hybrid shell. AcroForm fields are filled in place; **XFA forms are view only** (PDFium non-XFA build). Saving a filled form writes a **new file** by default ("Save filled copy…").

## 1 — Forms toolbar + field list (`1-forms-toolbar-field-list/`)

- **Layout:** Forms toolbar (Fill, Highlight fields, Clear…, Print, **Save filled copy…**). The **Fields** pane on the right (moved from the left in revision 1, owner's note 2026-12-22) lists every field with status (filled ✓, required empty, optional) and a "5 of 9 filled · 2 required left" progress bar. The focused field has a tooltip with its format hint.
- **Strength / cost:** clearest overview for long forms; takes a separate workspace and toolbar.

## 2 — Automatic form bar (`2-automatic-form-bar/`)

- **Layout:** no special mode. When a form is detected a bar appears under the toolbar: "This document has a form" · Highlight fields · Previous · Next field (Tab) · Clear… · "5 of 9 filled" · close. Date fields open a keyboard-operable date picker.
- **Strength / cost:** lightest and most direct; less overview of what is still missing.

## 3 — Form fill inspector (`3-form-fill-inspector/`)

- **Layout:** right inspector **Form** tab mirrors every field as a normal labelled input (synced with the page), with progress and **Save filled copy…**. Good for screen readers and long forms; typing in the inspector updates the page.
- **Strength / cost:** most accessible and best for long forms; duplicates the page and needs width.

## States in this batch

| Frame | Shows |
|---|---|
| `S13-{1,2,3}-light-standard-bengali` | Bengali UI and a Bengali form with Bengali digits |
| `S13-1-light-standard-state-validation-errors` | Required fields empty: red outline + "Required" text on the page, error summary in the pane |
| `S13-2-dark-standard-state-xfa-view-only` | Dynamic XFA form detected: warning bar "can't fill or save XFA forms — view only"; the placeholder text comes from inside the PDF |
| `S13-3-light-compact-state-signature-field` | Signature field selected: digital signing comes after 1.0; **Add visual signature…** labelled "Visual signature — not a digital signature", link to Signatures (S16) |

## Accessibility and keyboard

- Tab / Shift+Tab move through fields in the document's tab order; Space toggles check boxes and radio buttons; arrows move in the date picker.
- Required fields are marked with * **and** "Required" text; errors are announced and listed.
- Field highlight uses a fill plus a border, not colour alone.

## macOS

Same layouts; ⌘P print, ⌘S is "Save filled copy…" (never silent overwrite).
