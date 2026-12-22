/**
 * @file Every command of the app in one list. The menus, the command palette and the shortcuts all
 * read it, so a command has the same name everywhere. The names are in `locales/en/commands.json`.
 *
 * A command without `run` is part of the approved design but not built yet. It is shown as
 * unavailable with that reason, never as a button that does nothing.
 */
import {
  closeSettings,
  openSettings,
  openWorkspace,
  showDialog,
  showNextTab,
  togglePanel,
  useWindowStore,
} from '../../stores/window-store.js';
import { controlWindow } from '../../services/native/window.js';
import { WORKSPACES } from '../workspaces.js';

/**
 * @typedef {import('./shortcuts.js').Os} Os
 * @typedef {import('../workspaces.js').WorkspaceId} WorkspaceId
 *
 * @typedef {object} Command
 * @property {string} id Stable id, also the key of its name.
 * @property {string} [shortcut] Keys, for example `Mod+K`.
 * @property {string} [macShortcut] Keys on macOS when they differ.
 * @property {WorkspaceId} [workspace] The workspace it belongs to; none for the whole app.
 * @property {() => unknown} [run] What it does. Missing while it is not built.
 * @property {() => string | null} [unavailable] Key of the reason in `commands:reason`, or null.
 * @property {() => boolean} [isCurrent] True when it is the chosen one of a group.
 *
 * @typedef {'file' | 'edit' | 'view' | 'comment' | 'pages' | 'forms' | 'protect' | 'tools' | 'window' | 'help'} MenuId
 */

/** @type {{ id: MenuId, groups: Command[][] }[]} */
export const MENUS = [
  {
    id: 'file',
    groups: [
      [{ id: 'open', shortcut: 'Mod+O' }],
      [
        { id: 'save', shortcut: 'Mod+S' },
        { id: 'saveCopy', shortcut: 'Mod+Shift+S' },
        { id: 'export', workspace: 'process' },
      ],
      [
        { id: 'print', shortcut: 'Mod+P' },
        { id: 'properties', shortcut: 'Mod+D', workspace: 'read' },
      ],
      [
        {
          id: 'closeTab',
          shortcut: 'Mod+W',
          run: closeSettings,
          unavailable: () => (useWindowStore.getState().tab === 'settings' ? null : 'homeStays'),
        },
        { id: 'settings', shortcut: 'Mod+,', run: () => openSettings() },
      ],
      [{ id: 'exit', run: () => controlWindow('close') }],
    ],
  },
  {
    id: 'edit',
    groups: [
      [
        { id: 'undo', shortcut: 'Mod+Z' },
        { id: 'redo', shortcut: 'Mod+Y', macShortcut: 'Mod+Shift+Z' },
      ],
      [
        { id: 'editText', workspace: 'edit' },
        { id: 'editImages', workspace: 'edit' },
      ],
      [
        {
          // In a document this searches the text; that is not built yet.
          id: 'find',
          shortcut: 'Mod+F',
          workspace: 'read',
          run: () => openSettings('search'),
          unavailable: () => (useWindowStore.getState().tab === 'settings' ? null : 'notBuilt'),
        },
      ],
    ],
  },
  {
    id: 'view',
    groups: [
      WORKSPACES.map(({ id }, index) => ({
        id: `workspace.${id}`,
        shortcut: `Mod+${index + 1}`,
        run: () => openWorkspace(id),
        isCurrent: () => {
          const { tab, workspace } = useWindowStore.getState();
          return tab === 'workspace' && workspace === id;
        },
      })),
      [
        { id: 'zoomIn', shortcut: 'Mod++', workspace: 'read' },
        { id: 'zoomOut', shortcut: 'Mod+-', workspace: 'read' },
        { id: 'goToPage', shortcut: 'Mod+G', workspace: 'read' },
      ],
      [
        {
          id: 'fullScreen',
          shortcut: 'F11',
          macShortcut: 'Ctrl+Mod+F',
          run: () => controlWindow('toggleFullscreen'),
        },
      ],
    ],
  },
  {
    id: 'comment',
    groups: [
      [
        { id: 'highlight', shortcut: 'Mod+Shift+H', workspace: 'review' },
        { id: 'underline', workspace: 'review' },
        { id: 'strikeThrough', workspace: 'review' },
        { id: 'stickyNote', shortcut: 'Mod+Shift+N', workspace: 'review' },
        { id: 'drawing', workspace: 'review' },
      ],
      [{ id: 'exportComments', workspace: 'review' }],
    ],
  },
  {
    id: 'pages',
    groups: [
      [
        { id: 'rotatePages', workspace: 'organize' },
        { id: 'insertPages', workspace: 'organize' },
        { id: 'extractPages', workspace: 'organize' },
        { id: 'deletePages', workspace: 'organize' },
      ],
      [
        { id: 'combineFiles', workspace: 'organize' },
        { id: 'splitFile', workspace: 'organize' },
      ],
    ],
  },
  { id: 'forms', groups: [[{ id: 'fillForms', workspace: 'read' }]] },
  {
    id: 'protect',
    groups: [
      [
        { id: 'setPassword', workspace: 'protect' },
        { id: 'redact', workspace: 'protect' },
        { id: 'visualSignature', workspace: 'protect' },
        { id: 'verifySignatures', workspace: 'protect' },
      ],
    ],
  },
  {
    id: 'tools',
    groups: [
      [{ id: 'commandPalette', shortcut: 'Mod+K', run: () => showDialog('palette') }],
      [
        { id: 'recogniseText', workspace: 'process' },
        { id: 'convert', workspace: 'process' },
      ],
      [
        {
          id: 'jobs',
          run: () => togglePanel('jobs'),
          isCurrent: () => useWindowStore.getState().panel === 'jobs',
        },
      ],
    ],
  },
  {
    id: 'window',
    groups: [
      [
        { id: 'minimize', macShortcut: 'Mod+M', run: () => controlWindow('minimize') },
        { id: 'maximize', run: () => controlWindow('toggleMaximize') },
      ],
      [
        {
          id: 'nextTab',
          shortcut: 'Ctrl+Tab',
          run: showNextTab,
          unavailable: () => (useWindowStore.getState().isSettingsOpen ? null : 'oneTab'),
        },
      ],
    ],
  },
  {
    id: 'help',
    groups: [
      [
        { id: 'help', shortcut: 'F1' },
        { id: 'shortcuts', shortcut: 'Mod+/', run: () => openSettings('shortcuts') },
      ],
      [{ id: 'checkUpdates' }, { id: 'reportProblem' }],
      [{ id: 'licences' }, { id: 'about', run: () => showDialog('about') }],
    ],
  },
];

/** Every command in menu order. */
export const COMMANDS = MENUS.flatMap((menu) => menu.groups.flat());

const byId = new Map(COMMANDS.map((command) => [command.id, command]));

/**
 * Finds a command.
 *
 * @param {string} id Its id.
 * @returns {Command} The command.
 * @throws {Error} When there is no such command, which is a mistake in the code.
 */
export function getCommand(id) {
  const command = byId.get(id);
  if (!command) throw new Error(`Unknown command: ${id}`);
  return command;
}

/**
 * Gives the keys of a command on a system.
 *
 * @param {Command} command The command.
 * @param {Os} os The system.
 * @returns {string | undefined} For example `Mod+K`.
 */
export function shortcutOf(command, os) {
  return (os === 'macos' && command.macShortcut) || command.shortcut;
}

/**
 * Tells why a command cannot be used now.
 *
 * @param {Command} command The command.
 * @returns {string | null} Key of the reason in `commands:reason`, or null when it can be used.
 */
export function unavailableReason(command) {
  if (!command.run) return 'notBuilt';
  return command.unavailable?.() ?? null;
}

/**
 * Runs a command when it can be used.
 *
 * @param {string} id Its id.
 * @returns {boolean} True when it ran.
 */
export function runCommand(id) {
  const command = getCommand(id);
  if (!command.run || unavailableReason(command)) return false;
  command.run();
  return true;
}
