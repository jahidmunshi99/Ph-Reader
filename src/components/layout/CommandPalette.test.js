/**
 * @file Tests for finding and sorting commands in the palette.
 */
import { expect, it } from 'vitest';
import { groupCommands } from './CommandPalette.jsx';

const command = (/** @type {string} */ name, /** @type {object} */ more = {}) => ({
  id: name,
  name,
  keys: undefined,
  reason: undefined,
  isCurrent: undefined,
  workspace: undefined,
  ...more,
});
const commands = [
  command('Rotate pages', { workspace: 'organize' }),
  command('Rotate view', { workspace: 'read' }),
  command('Rotate object', { workspace: 'read', reason: 'Not built yet' }),
  command('Settings'),
];
const names = (/** @type {ReturnType<typeof groupCommands>} */ groups) =>
  groups.map((group) => [group.id, group.items.map((item) => item.name)]);

it('puts the current workspace first and what cannot be used last', () => {
  expect(names(groupCommands(commands, 'rot', 'read'))).toEqual([
    ['here', ['Rotate view']],
    ['others', ['Rotate pages']],
    ['unavailable', ['Rotate object']],
  ]);
});

it('has one list without a scope', () => {
  expect(names(groupCommands(commands, '', null))).toEqual([
    ['others', ['Rotate pages', 'Rotate view', 'Settings']],
    ['unavailable', ['Rotate object']],
  ]);
});

it('needs every typed word, in any order', () => {
  expect(names(groupCommands(commands, 'view ROT', 'read'))).toEqual([['here', ['Rotate view']]]);
  expect(groupCommands(commands, 'rotate banana', 'read')).toEqual([]);
});
