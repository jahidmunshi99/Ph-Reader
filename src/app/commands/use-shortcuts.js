/**
 * @file Listens to the shortcuts of all commands, except on macOS, where the system menu does it.
 */
import { useEffect } from 'react';
import { useWindowStore } from '../../stores/window-store.js';
import { usePlatform } from '../platform.js';
import { COMMANDS, runCommand, shortcutOf } from './registry.js';
import { matchesShortcut } from './shortcuts.js';

/** Commands that a text field does itself while the person types in it. */
export const FIELD_COMMANDS = ['undo', 'redo'];

/**
 * Tells if the person is typing in a field.
 *
 * @param {EventTarget | null} target Where the key was pressed.
 * @returns {boolean} True for fields.
 */
export function isField(target) {
  if (target instanceof HTMLInputElement) return !['checkbox', 'radio'].includes(target.type);
  return target instanceof HTMLTextAreaElement;
}

/**
 * Runs commands by their shortcuts while the component is shown. A shortcut of the app never
 * reaches the web view, which has its own idea of printing or searching. An open dialog keeps
 * commands from running behind it.
 */
export function useShortcuts() {
  const { os, info } = usePlatform();
  useEffect(() => {
    if (os === 'macos' && info) return undefined;
    const onKeyDown = (/** @type {KeyboardEvent} */ event) => {
      const command = COMMANDS.find((item) => {
        const shortcut = shortcutOf(item, os);
        return shortcut && matchesShortcut(event, shortcut, os);
      });
      if (!command || (FIELD_COMMANDS.includes(command.id) && isField(event.target))) return;
      event.preventDefault();
      if (!useWindowStore.getState().dialog) runCommand(command.id);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [os, info]);
}
