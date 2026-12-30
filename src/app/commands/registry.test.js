/**
 * @file The command list is complete and has no doubles.
 */
import { beforeEach, expect, it } from 'vitest';
import texts from '../../locales/en/commands.json';
import { INITIAL_WINDOW, useWindowStore } from '../../stores/window-store.js';
import {
  COMMANDS,
  MENUS,
  runCommand,
  shortcutOf,
  unavailableReason,
  getCommand,
} from './registry.js';

beforeEach(() => useWindowStore.setState(INITIAL_WINDOW));

/**
 * Looks up a text by its dotted key.
 *
 * @param {string} key For example `workspace.home`.
 * @returns {unknown} The text.
 */
function nameOf(key) {
  return key
    .split('.')
    .reduce((/** @type {any} */ level, part) => level?.[part], /** @type {unknown} */ (texts.name));
}

it('names every menu and command', () => {
  for (const menu of MENUS) expect(texts.menu[menu.id]).toBeTypeOf('string');
  for (const command of COMMANDS) expect(nameOf(command.id), command.id).toBeTypeOf('string');
});

it('has no id and no shortcut twice', () => {
  expect(new Set(COMMANDS.map((command) => command.id)).size).toBe(COMMANDS.length);
  for (const os of /** @type {const} */ (['windows', 'macos'])) {
    const keys = COMMANDS.map((command) => shortcutOf(command, os)).filter(Boolean);
    expect(new Set(keys).size, os).toBe(keys.length);
  }
});

it('never runs a command that is not built or not possible', () => {
  expect(runCommand('help')).toBe(false);
  expect(unavailableReason(getCommand('help'))).toBe('notBuilt');
  expect(unavailableReason(getCommand('exportComments'))).toBe('noDocument');
  expect(runCommand('save')).toBe(false);
  expect(unavailableReason(getCommand('save'))).toBe('nothingToSave');
  expect(runCommand('zoomIn')).toBe(false);
  expect(unavailableReason(getCommand('zoomIn'))).toBe('noDocument');
  expect(runCommand('closeTab')).toBe(false);
  expect(unavailableReason(getCommand('closeTab'))).toBe('noTabHere');
});

it('opens and closes Settings and keeps the workspace', () => {
  runCommand('workspace.review');
  runCommand('settings');
  expect(useWindowStore.getState()).toMatchObject({ tab: 'settings', isSettingsOpen: true });
  runCommand('workspace.review');
  expect(useWindowStore.getState().tab).toBe('workspace');
  runCommand('nextTab');
  expect(useWindowStore.getState().tab).toBe('settings');
  runCommand('closeTab');
  expect(useWindowStore.getState()).toMatchObject({
    tab: 'workspace',
    isSettingsOpen: false,
    workspace: 'review',
  });
});
