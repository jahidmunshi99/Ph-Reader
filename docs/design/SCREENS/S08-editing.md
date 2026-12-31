# S08 Editing

Chosen by the owner: **1, toolbar and inspector** ([alternatives](../../phase-0.5/mockups/batch-2/S08-pdf-editing/README.md)). Approved 2026-12-22.

![Editing](../../phase-0.5/final-design/S08-editing/S08-light-standard.png)

## Layout

Edit toolbar only: the tools (select, text, image, shape, overlay), then what belongs to the chosen object. The inspector of the first design was removed on 2026-12-24 ([Edit without the Properties panel](../changes/2026-12-24-edit-toolbar/README.md)); the pictures below still show it.

## Behaviour

- Arrow keys move an object by 1 pt, Shift with arrows by 10 pt. Position and size can be typed.
- Overlay only covers content; it is labelled not secure and points to Redact.
- Words that the page already has can be changed (since 2026-12-31, see below). Pictures that a file already has cannot.
- Saving a signed file always makes a copy.

## Changed since the batch review

- Handles use the page accent, so they are clear on white in every theme.

## As built (2026-12-23)

- Three fonts that every PDF program has (Helvetica, Times, Courier) and Western letters only; the notice about Bengali shaping is not shown, because 1.0 has none.
- The toolbar shows only what fits the chosen object or the tool in use: font, size, bold, italic and colour for text; line colour, fill and line width for shapes; colour for overlays. A chosen object also has its order, Delete and "Size and position", which opens X, Y, width and height. Text has a button to write the words again. The height of a text box follows from its words and can only be read.
- An image goes to the middle of the visible page at once; it is chosen in the file dialog of the system.
- Objects can be changed until the document is closed. After that they are part of the page like everything else.
- What an overlay does not do is said over the lower edge of the pages while one is made or chosen. A file that cannot be changed says so above the pages.
- Images that a file already has cannot be moved or removed ([ADR 0008](../../decisions/0008-marks-with-qpdf.md)).

## Words of the page (2026-12-31)

Asked for by the owner ([ADR 0020](../../decisions/0020-words-of-a-page.md)). It uses the parts that Edit already had.

- With Select, every line that can be changed has a faint outline. A click, or Enter with the focus on it, opens the line where it stands, with its size and colour. While it is written it shows in a similar font, and afterwards in its own. The arrow keys go from line to line.
- The line then is a text box like any other: it can be moved, get another look, and be undone. The list of fonts has "As in the file". Delete takes the words off the page.
- A letter that the font of the file lacks gives a similar font for the whole line, and a notice names the letter.
- A page without such lines says so at its lower edge. Words of a scan, words in a script that PhReader cannot write, and words that cannot be taken out safely give a notice with the reason.
- The text after the line stays where it is.

## Components

Toolbar, popover, number field, list, selected object, notice, banner. Rules: [COMPONENTS.md](../COMPONENTS.md).

## Smallest window (960 × 600)

Below 1280 px the tools have no words. Below 1120 px the order of objects is in "Size and position".

## States and pictures

| Shows | Theme | Window | Files |
|---|---|---|---|
| Main view | Light | 1280 × 720 | [PNG](../../phase-0.5/final-design/S08-editing/S08-light-compact.png) · [SVG](../../phase-0.5/final-design/S08-editing/S08-light-compact.svg) |
| Main view | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S08-editing/S08-light-standard.png) · [SVG](../../phase-0.5/final-design/S08-editing/S08-light-standard.svg) |
| Main view | Dark | 1280 × 720 | [PNG](../../phase-0.5/final-design/S08-editing/S08-dark-compact.png) · [SVG](../../phase-0.5/final-design/S08-editing/S08-dark-compact.svg) |
| Main view | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S08-editing/S08-dark-standard.png) · [SVG](../../phase-0.5/final-design/S08-editing/S08-dark-standard.svg) |
| Bengali | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S08-editing/S08-light-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S08-editing/S08-light-standard-bengali.svg) |
| Bengali | Dark | 1440 × 900 | [PNG](../../phase-0.5/final-design/S08-editing/S08-dark-standard-bengali.png) · [SVG](../../phase-0.5/final-design/S08-editing/S08-dark-standard-bengali.svg) |
| Save a copy | Light | 1440 × 900 | [PNG](../../phase-0.5/final-design/S08-editing/S08-light-standard-state-save-copy.png) · [SVG](../../phase-0.5/final-design/S08-editing/S08-light-standard-state-save-copy.svg) |
