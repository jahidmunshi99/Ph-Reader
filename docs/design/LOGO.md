# Logo

![The PhReader logo](../../src/assets/logo.svg)

An open book on a dark blue tile. Coloured pages rise from its spine. It carries no letters.

Chosen by the owner on 2026-12-22 as number 2 of [three logos](changes/2026-12-22-logo/README.md).

## Files

| File | Used for |
|---|---|
| `src/assets/logo.svg` | The master: title bar, About window, README, everything new |
| `src-tauri/icons/icon.svg` | The same drawing with the margin that macOS icons have |
| `src-tauri/icons/icon.icns`, `128x128*.png` | Made from `icon.svg` |
| `src-tauri/icons/icon.ico`, `32x32.png` | Made from `logo.svg`: the app and the installer on Windows |

After a change of the master, copy its shapes to `icon.svg` (only the `viewBox` differs) and make the other files again:

```sh
pnpm tauri icon src-tauri/icons/icon.svg -o /tmp/mac
pnpm tauri icon src/assets/logo.svg -o /tmp/windows
```

## Rules

- Do not change the colours, turn it, or take the book off its tile.
- Not smaller than 16 px. Leave a quarter of its width free around it.
- Next to the name, the name is written "PhReader" in Inter, semibold.
- In the app it is decoration beside the name, so its alternative text is empty.

## Icon of PDF files on Windows

![The icon of PDF files](../../src-tauri/icons/pdf-file-large.svg)

When PhReader is the default app for PDF files, Explorer shows this icon on them, not the logo: a white page with a folded corner, a red outline, the open book in red and the word PDF. [Chosen by the owner](changes/2026-12-23-pdf-file-icon/README.md) on 2026-12-23.

| File in `src-tauri/icons/` | Used for |
|---|---|
| `pdf-file-large.svg` | 64 px and larger |
| `pdf-file-medium.svg` | 32 to 48 px: thicker lines, larger letters |
| `pdf-file-small.svg` | 16 to 24 px: no letters, they cannot be read |
| `pdf-file.ico` | Made from the three with `node scripts/make-pdf-file-icon.js` |

The installer sets it (`src-tauri/windows/installer-hooks.nsh`). It never makes PhReader the default app; the user does that in Windows. The app itself keeps the logo everywhere. On macOS PDF files have no icon of ours.

The red `#FF2116` was measured from Adobe's PDF icon at the owner's wish. The book is ours, Adobe's mark is not used. Red and white are close to Adobe's icon all the same, so include this icon in the check below.

## Is it free to use?

The owner changed the name from "Ph Reader" to "PhReader" on 2026-12-24. One web search for the new spelling that day found no app with that name; registers of trademarks were not searched for it.

On 2026-12-22 a web search by words found no identical logo in use and no registered mark "Ph Reader". That is not a legal clearance: no search by picture in a trademark register was made. Do that, for example in the [WIPO Global Brand Database](https://branddb.wipo.int/en/similarlogo), before the first public release.
