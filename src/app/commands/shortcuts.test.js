/**
 * @file Tests for writing and recognising shortcuts.
 */
import { describe, expect, it } from 'vitest';
import { formatShortcut, matchesShortcut } from './shortcuts.js';

describe('formatShortcut', () => {
  it('writes shortcuts the way each system does', () => {
    expect(formatShortcut('Mod+Shift+S', 'windows')).toBe('Ctrl+Shift+S');
    expect(formatShortcut('Mod+Shift+S', 'macos')).toBe('⇧⌘S');
    expect(formatShortcut('Ctrl+Mod+F', 'macos')).toBe('⌃⌘F');
    expect(formatShortcut('F1', 'windows')).toBe('F1');
    expect(formatShortcut('F1', 'macos')).toBe('F1');
    expect(formatShortcut('Mod++', 'macos')).toBe('⌘+');
  });
});

describe('matchesShortcut', () => {
  const press = (/** @type {string} */ key, /** @type {KeyboardEventInit} */ init = {}) =>
    new KeyboardEvent('keydown', { key, ...init });

  it('uses Command on macOS and Ctrl elsewhere', () => {
    expect(matchesShortcut(press('k', { metaKey: true }), 'Mod+K', 'macos')).toBe(true);
    expect(matchesShortcut(press('k', { ctrlKey: true }), 'Mod+K', 'macos')).toBe(false);
    expect(matchesShortcut(press('k', { ctrlKey: true }), 'Mod+K', 'windows')).toBe(true);
  });

  it('knows the plus key', () => {
    expect(matchesShortcut(press('+', { ctrlKey: true }), 'Mod++', 'windows')).toBe(true);
    expect(matchesShortcut(press('-', { ctrlKey: true }), 'Mod++', 'windows')).toBe(false);
  });

  it('refuses extra keys', () => {
    const event = press('K', { ctrlKey: true, shiftKey: true });
    expect(matchesShortcut(event, 'Mod+K', 'windows')).toBe(false);
    expect(matchesShortcut(event, 'Mod+Shift+K', 'windows')).toBe(true);
  });
});

it('knows plus with and without Shift, because it shares its key with "="', () => {
  const press = (/** @type {string} */ key, shiftKey = false) =>
    matchesShortcut(
      new KeyboardEvent('keydown', { key, shiftKey, ctrlKey: true }),
      'Mod++',
      'windows',
    );
  expect([press('+'), press('+', true), press('='), press('-')]).toEqual([true, true, true, false]);
});
