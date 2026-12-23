# Logo

![The Ph Reader logo](../../src/assets/logo.svg)

An open book on a dark blue tile. Coloured pages rise from its spine. It carries no letters.

Chosen by the owner on 2026-12-22 as number 2 of [three logos](changes/2026-12-22-logo/README.md).

## Files

| File | Used for |
|---|---|
| `src/assets/logo.svg` | The master: title bar on Windows, About window, README, everything new |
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
- Next to the name, the name is written "Ph Reader" in Inter, semibold.
- In the app it is decoration beside the name, so its alternative text is empty.

## Is it free to use?

On 2026-12-22 a web search by words found no identical logo in use and no registered mark "Ph Reader". That is not a legal clearance: no search by picture in a trademark register was made. Do that, for example in the [WIPO Global Brand Database](https://branddb.wipo.int/en/similarlogo), before the first public release.
