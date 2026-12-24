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
import { FIELD_COMMANDS, isField } from './use-shortcuts.js';

/** @typedef {import('../../services/native/menu.js').NativeMenuItem} NativeMenuItem */

/** Commands that macOS keeps in the app menu, or provides itself. */
const MOVED = ['settings', 'exit', 'about', 'minimize', 'maximize'];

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
    const isForField = FIELD_COMMANDS.includes(id);
    const keys = reason && !isForField ? undefined : (macShortcut ?? shortcut);
    return {
      id,
      text: name,
      accelerator: keys?.replace('Mod', 'Cmd'),
      // While someone types they undo that, whatever happened to the document.
      enabled: !reason || isForField,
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
    // The item of macOS itself would end the app without asking about changes.
    [{ ...item('exit'), text: t('system.Quit'), accelerator: 'Cmd+Q' }],
  ]);
  /** @type {Partial<Record<import('./registry.js').MenuId, NativeMenuItem[][]>>} */
  const extra = {
    edit: [[system('Cut'), system('Copy'), system('Paste'), system('SelectAll')]],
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
      if (FIELD_COMMANDS.includes(id) && isField(document.activeElement)) {
        // Old, but still the only way to reach the undo of a field.
        document.execCommand(id);
        return;
      }
      if (!useWindowStore.getState().dialog) runCommand(id);
    });
  }, [wanted]);
}
