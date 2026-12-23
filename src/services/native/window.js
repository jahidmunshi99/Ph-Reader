/**
 * @file Controls of the native window. In a browser, as in the interface tests, they do nothing.
 */
import { isTauri } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { logProblem } from './log.js';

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

/**
 * Asks before the window closes, whoever closes it.
 *
 * @param {() => boolean} mustAsk Tells if there is something to ask.
 * @param {() => Promise<boolean>} ask Asks, and tells if the window can close.
 * @returns {() => void} Stops asking.
 */
export function watchClosing(mustAsk, ask) {
  if (!isTauri()) return () => {};
  const window = getCurrentWindow();
  const stop = window.onCloseRequested(async (event) => {
    if (!mustAsk()) return;
    event.preventDefault();
    if (await ask()) await window.destroy();
  });
  stop.catch((error) => logProblem('closing', error));
  return () => void stop.then((unlisten) => unlisten()).catch(() => {});
}
