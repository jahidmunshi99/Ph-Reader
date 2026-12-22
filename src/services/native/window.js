/**
 * @file Controls of the native window. In a browser, as in the interface tests, they do nothing.
 */
import { isTauri } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';

/** @type {Record<'minimize' | 'toggleMaximize' | 'close' | 'toggleFullscreen', (w: import('@tauri-apps/api/window').Window) => Promise<void>>} */
const ACTIONS = {
  minimize: (window) => window.minimize(),
  toggleMaximize: (window) => window.toggleMaximize(),
  close: (window) => window.close(),
  toggleFullscreen: async (window) => window.setFullscreen(!(await window.isFullscreen())),
};

/**
 * Does one thing with the window.
 *
 * @param {keyof typeof ACTIONS} action What to do.
 * @returns {Promise<void>} Resolves when it is done.
 */
export async function controlWindow(action) {
  if (isTauri()) await ACTIONS[action](getCurrentWindow());
}

/**
 * Sets the title that the task bar and screen readers use.
 *
 * @param {string} title The title.
 * @returns {Promise<void>} Resolves when it is set.
 */
export async function setWindowTitle(title) {
  document.title = title;
  if (isTauri()) await getCurrentWindow().setTitle(title);
}
