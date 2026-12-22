/**
 * @file Keeps the macOS menu bar the same as the command list.
 */
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { setSystemMenu } from '../../services/native/menu.js';
import { useWindowStore } from '../../stores/window-store.js';
import { usePlatform } from '../platform.js';
import { getCommand, MENUS, runCommand } from './registry.js';
import { useCommandView } from './use-command.js';

/** @typedef {import('../../services/native/menu.js').NativeMenuItem} NativeMenuItem */

/** Commands that macOS keeps in the app menu, or provides itself. */
const MOVED = ['settings', 'exit', 'about', 'undo', 'redo', 'minimize', 'maximize'];

/** @type {NativeMenuItem} */
const SEPARATOR = { system: 'Separator' };

/**
 * Puts separators between groups and leaves out empty groups.
 *
 * @param {NativeMenuItem[][]} groups The groups.
 * @returns {NativeMenuItem[]} One list.
 */
function joinGroups(groups) {
  return groups
    .filter((group) => group.length > 0)
    .flatMap((group, index) => (index > 0 ? [SEPARATOR, ...group] : group));
}

/**
 * Builds the menus for macOS.
 *
 * @param {(id: string) => import('./use-command.js').CommandView} view Describes a command.
 * @param {(key: string) => string} t Texts of the `commands` file.
 * @returns {import('../../services/native/menu.js').NativeMenu[]} The menus.
 */
export function buildSystemMenus(view, t) {
  const item = (/** @type {string} */ id) => {
    const { name, reason, isCurrent } = view(id);
    const { shortcut, macShortcut } = getCommand(id);
    const keys = reason ? undefined : (macShortcut ?? shortcut);
    return {
      id,
      text: name,
      accelerator: keys?.replace('Mod', 'Cmd'),
      enabled: !reason,
      checked: isCurrent,
    };
  };
  const system = (/** @type {NonNullable<NativeMenuItem['system']>} */ name) => ({
    system: name,
    text: t(`system.${String(name)}`),
  });

  const app = joinGroups([
    [item('about')],
    [{ ...item('settings'), text: t('system.Settings') }],
    [system('Services')],
    [system('Hide'), system('HideOthers'), system('ShowAll')],
    [system('Quit')],
  ]);
  /** @type {Partial<Record<import('./registry.js').MenuId, NativeMenuItem[][]>>} */
  const extra = {
    edit: [
      [system('Undo'), system('Redo')],
      [system('Cut'), system('Copy'), system('Paste'), system('SelectAll')],
    ],
    window: [[system('Minimize'), system('Maximize')]],
  };
  return [
    { text: t('system.app'), items: app },
    ...MENUS.map((menu) => ({
      text: t(`menu.${menu.id}`),
      items: joinGroups([
        ...(extra[menu.id] ?? []),
        ...menu.groups.map((group) =>
          group.filter(({ id }) => !MOVED.includes(id)).map(({ id }) => item(id)),
        ),
      ]),
    })),
  ];
}

/** Shows the menus in the system menu bar on macOS and keeps them up to date. */
export function useSystemMenu() {
  const { t } = useTranslation('commands');
  const { os, info } = usePlatform();
  const view = useCommandView();
  const isActive = os === 'macos' && info !== null;
  // Rebuilt only when something in it changes, because every change replaces the whole menu bar.
  const wanted = isActive ? JSON.stringify(buildSystemMenus(view, t)) : '';
  useEffect(() => {
    if (!wanted) return;
    void setSystemMenu(JSON.parse(wanted), (id) => {
      if (!useWindowStore.getState().dialog) runCommand(id);
    });
  }, [wanted]);
}
