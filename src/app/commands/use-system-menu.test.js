/**
 * @file The macOS menu bar has every command once and follows the rules of macOS.
 */
import { expect, it } from 'vitest';
import { COMMANDS } from './registry.js';
import { buildSystemMenus } from './use-system-menu.js';

const menus = buildSystemMenus(
  (id) => ({
    id,
    name: id,
    keys: undefined,
    reason: id === 'open' ? 'Not built yet' : undefined,
    isCurrent: id === 'workspace.home' ? true : undefined,
    workspace: undefined,
  }),
  (key) => key,
);
const items = menus.flatMap((menu) => menu.items);

it('has every command exactly once', () => {
  // macOS provides these four itself, and quitting takes the place of Exit.
  const provided = ['exit', 'undo', 'redo', 'minimize', 'maximize'];
  const expected = COMMANDS.map(({ id }) => id).filter((id) => !provided.includes(id));
  expect(items.flatMap((item) => item.id ?? []).sort()).toEqual(expected.sort());
});

it('puts Settings, About and Quit in the app menu', () => {
  const app = menus[0]?.items ?? [];
  expect(app.map((item) => item.id ?? item.system)).toEqual(
    expect.arrayContaining(['about', 'settings', 'Services', 'Quit']),
  );
});

it('has the text commands of macOS, without which Copy and Paste do not work in fields', () => {
  const systems = items.map((item) => item.system);
  expect(systems).toEqual(expect.arrayContaining(['Undo', 'Cut', 'Copy', 'Paste', 'SelectAll']));
});

it('gives no keys to a command that cannot be used', () => {
  expect(items.find((item) => item.id === 'open')).toMatchObject({
    enabled: false,
    accelerator: undefined,
  });
  expect(items.find((item) => item.id === 'workspace.home')).toMatchObject({
    enabled: true,
    checked: true,
    accelerator: 'Cmd+1',
  });
});

it('never starts, ends or doubles a separator', () => {
  for (const menu of menus) {
    const kinds = menu.items.map((item) => item.system === 'Separator');
    expect(kinds[0]).toBe(false);
    expect(kinds.at(-1)).toBe(false);
    expect(kinds.some((now, index) => now && kinds[index + 1])).toBe(false);
  }
});
