/**
 * @file Puts the app's commands in the system menu bar on macOS.
 */
import { Menu } from '@tauri-apps/api/menu';

/**
 * @typedef {object} NativeMenuItem
 * @property {string} [id] Command id. Missing for a separator or a system item.
 * @property {string} [text] Words in the menu.
 * @property {string} [accelerator] Shortcut in Tauri's spelling.
 * @property {boolean} [enabled] False when the command cannot be used now.
 * @property {boolean} [checked] Shows a check mark; left out for commands that are not a choice.
 * @property {import('@tauri-apps/api/menu').PredefinedMenuItemOptions['item']} [system] An item
 *   that macOS provides, such as Copy or Quit.
 *
 * @typedef {{ text: string, items: NativeMenuItem[] }} NativeMenu
 */

/**
 * Replaces the system menu bar.
 *
 * @param {NativeMenu[]} menus The menus from left to right; the first is the app menu.
 * @param {(id: string) => void} onCommand Called with the command id.
 * @returns {Promise<void>} Resolves when the menu bar is shown.
 */
export async function setSystemMenu(menus, onCommand) {
  const menu = await Menu.new({
    items: menus.map(({ text, items }) => ({
      text,
      items: items.map((item) =>
        item.system
          ? { item: item.system, text: item.text }
          : {
              id: item.id,
              text: item.text ?? '',
              accelerator: item.accelerator,
              enabled: item.enabled,
              ...(item.checked === undefined ? {} : { checked: item.checked }),
              action: () => onCommand(item.id ?? ''),
            },
      ),
    })),
  });
  await menu.setAsAppMenu();
}
