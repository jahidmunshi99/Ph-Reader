# S08 — PDF editing workspace (Batch 2)

All three alternatives sit inside the hybrid shell with **Edit** active on the rail. The sample shows a Bengali text box ("অনুমোদিত · ২১ ডিসেম্বর ২০২৬") added to page 3. Editing the original text is **not** in 1.0 (approved scope); every alternative says so in plain words.

## The four editing categories (must be clear in every alternative)

| Category | 1.0 | How it is shown |
|---|---|---|
| Add text, images, shapes | Yes | Normal tools |
| Move or resize what you added | Yes | Selection handles, inspector or object list |
| Overlay (cover something) | Yes, labelled **not secure** | Dashed amber style, warning icon, link to Redact |
| Change the original text | No (later) | Notice with alternatives |

## 1 — Edit toolbar + inspector (`1-edit-toolbar-inspector/`)

- **Layout:** toolbar with Select, Add text, Image, Shape, then font, size, bold, italic, colour, then a separate dashed **Overlay** button with a warning icon. Right inspector: position and size in points, font, size, colour, a Bengali/Latin preview, a "Bengali shaping is on" note, and Arrange.
- **Strength / cost:** most familiar; the inspector is always open, which narrows the page.

## 2 — Edit mode with clear limits (`2-edit-mode-limits/`)

- **Layout:** tinted Edit mode toolbar with Done. Clicking existing text outlines the paragraph and opens a popover: "Editing existing text isn't available in 1.0", with three choices: **Add a text box on top** (focused, recommended), **Cover with an overlay** (not secure), **Remove it with Redact…** (Protect workspace). Right panel: formatting for new text (font, size, script Auto Bengali + Latin, style, colour) and a "What you can edit in 1.0" list.
- **Strength / cost:** clearest about limits; one more mode to enter and leave.

## 3 — Object layers (`3-object-layers/`)

- **Layout:** canvas with snapping guides (magenta dashed lines and a distance label) and a floating format bar above the selected object. Right panel **Objects on this page**: drag handle, type, name, visibility or lock; the overlay is tagged **Not secure**; the original page content is a locked row. Arrange buttons and a keyboard legend (Tab next object, arrows 1 pt, Shift+arrows 10 pt).
- **Strength / cost:** most precise for many objects; heaviest for a quick correction.

## States in this batch

| Frame | Shows |
|---|---|
| `S08-{1,2,3}-light-standard-bengali` | Bengali UI with the Bengali text box |
| `S08-1-dark-standard-state-save-copy` | Save: **Save a copy** is the default; Overwrite warns that no backup is kept and signatures become invalid |
| `S08-2-light-compact-state-overlay-warning` | "An overlay is not redaction" with **Use Redact instead** as the primary button |

## Accessibility and keyboard

- Objects can be selected with Tab and moved with arrow keys; nothing requires a mouse drag.
- The object list (alternative 3) and inspector (alternative 1) expose position and size as editable fields.
- Warnings use icon + text + colour; the overlay's "not secure" status is in its accessible name.
- Bengali text uses Noto Sans Bengali by default; the preview shows conjuncts (ক্ষ, জ্ঞ, ন্ত্র) so shaping problems are visible before saving.

## macOS

Same layouts; ⌘Z / ⇧⌘Z for undo and redo; Edit menu in the system menu bar.
