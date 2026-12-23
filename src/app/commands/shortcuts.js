/**
 * @file Shortcuts: how they are written, shown on each system and recognised. A shortcut is written
 * as `Mod+Shift+S`; `Mod` is Command on macOS and Ctrl elsewhere.
 */

/** @typedef {'macos' | 'windows' | 'linux'} Os */

/** Order and signs of the modifier keys in macOS menus. */
const MAC_SIGNS = /** @type {const} */ ([
  ['Ctrl', '⌃'],
  ['Alt', '⌥'],
  ['Shift', '⇧'],
  ['Mod', '⌘'],
]);

/**
 * Takes a shortcut apart. The last part is the key, which can itself be `+`.
 *
 * @param {string} shortcut For example `Mod+Shift+S` or `Mod++`.
 * @returns {{ key: string, modifiers: string[] }} The key and the modifier names.
 */
function parse(shortcut) {
  const [, before = '', key = ''] = /^(.*?)\+?([^+]+|\+)$/.exec(shortcut) ?? [];
  return { key, modifiers: before.split('+').filter(Boolean) };
}

/**
 * Writes a shortcut the way the system does.
 *
 * @param {string} shortcut For example `Mod+Shift+S`.
 * @param {Os} os The system.
 * @returns {string} `⇧⌘S` on macOS, `Ctrl+Shift+S` elsewhere.
 */
export function formatShortcut(shortcut, os) {
  if (os !== 'macos') return shortcut.replace('Mod', 'Ctrl');
  const { key, modifiers } = parse(shortcut);
  const signs = MAC_SIGNS.filter(([name]) => modifiers.includes(name)).map(([, sign]) => sign);
  return `${signs.join('')}${key}`;
}

/**
 * Tells if a key press is a shortcut.
 *
 * @param {KeyboardEvent} event The key press.
 * @param {string} shortcut For example `Mod+Shift+S`.
 * @param {Os} os The system.
 * @returns {boolean} True when exactly these keys are pressed.
 */
export function matchesShortcut(event, shortcut, os) {
  const { key, modifiers } = parse(shortcut);
  const isMac = os === 'macos';
  const needsControl = modifiers.includes('Ctrl') || (modifiers.includes('Mod') && !isMac);
  const needsCommand = modifiers.includes('Mod') && isMac;
  // On most keyboards the plus sign shares its key with `=`; both mean plus, with Shift or without.
  const isPlus = key === '+' && (event.key === '+' || event.key === '=');
  return (
    (isPlus || event.key.toLowerCase() === key.toLowerCase()) &&
    event.ctrlKey === needsControl &&
    event.metaKey === needsCommand &&
    event.altKey === modifiers.includes('Alt') &&
    (isPlus || event.shiftKey === modifiers.includes('Shift'))
  );
}
