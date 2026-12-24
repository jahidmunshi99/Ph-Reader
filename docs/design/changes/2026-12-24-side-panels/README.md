# The two sides of a document (2026-12-24)

After the new top bar the owner asked for three things: the toolbar for reading only while a PDF is read, the tools on the right instead of the left, and the navigator on the left. Both sides can be hidden and shown, as in Acrobat DC.

| Picture | Tools | Save, undo and redo | Chosen |
|---|---|---|---|
| [1](design-1.png) | A list on the right with names, only icons beside the panels of a tool. A strip at the edge hides each side | At the start of each toolbar | **yes** |
| [2](design-2.png) | The dark rail, moved to the right. Buttons in the tab row hide the sides | At the end of the tab row | no |
| [3](design-3.png) | All tools of a workspace inside the right panel, no toolbar above the page | Beside the logo | no |

Decided while building:

- The navigator starts open in windows of 1440 px and more. In smaller ones only its icons are there, so that the page keeps its space.
- Tools that are not built yet are grey in the list and say so.
- The navigator and the attachments are on the left and open one at a time. In Organize the pages to arrange stand there.
- F4 hides and shows the left side, Shift+F4 the list of tools.
- While editing, page number and zoom are in the View menu and on the keyboard.

![The built window](built.png)
