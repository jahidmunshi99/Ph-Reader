# Component specifications

- **Status:** approved by the owner on 2026-12-22 ([decision 0004](../decisions/0004-final-design-approval.md)). The blue accent was approved the same day.

Names are for the design. They do not decide any code. Pictures: [controls](../phase-0.5/design-system/sheets/05-controls-light.png) · [forms](../phase-0.5/design-system/sheets/06-forms-light.png) · [messages](../phase-0.5/design-system/sheets/07-messages-light.png) · [shell](../phase-0.5/design-system/sheets/08-shell-light.png) · [page](../phase-0.5/design-system/sheets/09-page-light.png).

Every control has normal, hover, pressed, keyboard focus and unavailable states. Hover moves the surface 9 % towards black (light) or white (dark), pressed 18 %. Focus is a 2 px ring outside the control. An unavailable control says why, in a tooltip or a line below.

## Buttons and controls

| Component | Look | Rules |
|---|---|---|
| Primary button | `accent/base`, 600 weight | One per view |
| Secondary button | `line/control` edge | Cancel and other actions |
| Soft button | `accent/soft` | Adding to a list |
| Danger button | `danger/base` | Only for removing content for good; focus starts on Cancel |
| Quiet button | No edge until hover | Toolbars |
| Icon button | 28 px with a 16 px icon; 32 and 18 in the toolbar of the document | Always a tooltip and a spoken name |
| Toggle, segmented choice | Selected has soft fill and an edge | Up to four choices; more use a list |
| Star | Outline, or filled with an edge in `warning/base` | Marks a file |
| Switch | Check mark when on, On or Off beside it | Takes effect at once |
| Checkbox, radio | 16 px, label is part of the target | Takes effect with the dialog's button |
| Stepper, slider | Value always written | Arrow keys change by one step |
| Filter chip | 24 px, count inside | Selected has fill and edge |
| Link | `accent/base`, 600 weight | Opens something; "…" if it asks first |

## Fields

| Component | Rules |
|---|---|
| Text field | Label above and always visible, help below. Checked when the person leaves it |
| Error | `danger/base` edge, icon and words: what is wrong and what fits |
| Password | Show button, paste allowed, Caps Lock notice |
| List | Opens below; type to find; arrows and Enter |
| Search | Icon, clear button, count of results spoken |
| PDF form field | Always light colours; required is written, not only coloured |

## Messages

| Component | When | Rules |
|---|---|---|
| Banner | A problem with this document | Under the toolbar, stays until solved or closed, F6 reaches it |
| Notification | Progress or undo | Bottom right, never the only place for an error |
| Notice in a panel | Fact about the panel's content | Not closable if still true |
| Dialog | One task, or an answer needed now | 480, 620 or 880 wide; title, close, Cancel left of the main action; Esc cancels |
| Tooltip | Name and shortcut | After 0.5 s or on focus; Esc hides it |
| Mark on Jobs | Jobs count, update found | Also in the spoken name |

Apart from a password request or a choice about unsaved work, nothing opens over the document by itself.

## Window parts

| Component | Rules |
|---|---|
| Title bar | Logo, file name, Ph Reader. Native buttons of each system. Dark in both themes |
| Menu bar | All commands. In the system bar on macOS. Dark in both themes |
| Tabs | Home and Tools, then documents and Settings, on `surface/strip`. Active has a line on top, unsaved a dot. Ctrl+Tab moves, Ctrl+W closes |
| List of tools | On the right of a document. Names while reading, icons beside other panels and in a small window |
| Side strip | 14 px, at the inner edge of each side; hides and shows it. Its arrow points to where the side goes |
| Toolbar | Only the tools of this workspace. All but Read begin with save, undo and redo and end with Close. What does not fit goes to a More menu |
| Right panel | One at a time, 300 to 400 px, can be resized and closed |
| Navigator | Headings tree with thumbnails inside |
| Floating toolbar | Next to selected text. Does not take focus by itself |
| Command palette | In the middle of the window, with a height that does not change. Current workspace first; unavailable commands show the reason |
| Card, list row | Whole row is the target; rows 38 to 54 px |

## PDF page

| Component | Rules |
|---|---|
| Page | White, soft shadow, 18 px above the first, 16 px between pages |
| Selection | Blue in every theme |
| Highlight | Marker colour under black text |
| Search match | Yellow; the current one orange with a blue edge |
| Selected object | `accent/on-page` edge, 8 px handles (24 px target) |
| Marked for redaction | Red edge over readable text; black only after Apply |
| Thumbnail | Current has an edge; selected has fill and a check; scanned has a badge |
