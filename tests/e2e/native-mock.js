/**
 * @file Stands in for the native side in the browser tests.
 */

/**
 * Makes the page believe it runs in the app. Every call is written to `window.nativeCalls`.
 *
 * @param {import('@playwright/test').Page} page The page, before it is opened.
 * @param {{ os: 'windows' | 'macos', arch: string }} system The system to pretend.
 * @param {object} [start] What differs in the answer of `load_settings`.
 * @returns {Promise<void>} Resolves when the page is prepared.
 */
export async function pretendNative(page, system, start = {}) {
  await page.addInitScript(([info, start]) => {
    /** @type {{ command: string, args: any }[]} */
    const calls = [];
    let nextId = 1;
    const answers = /** @type {Record<string, unknown>} */ ({
      app_info: { version: '0.1.0', ...info },
      load_settings: {
        settings: { theme: 'system', reduceMotion: false },
        notice: null,
        dataFolder: '/data',
        logFile: '/logs/ph-reader.log',
        ...start,
      },
      'plugin:menu|new': [1, 'menu'],
      'plugin:window|is_fullscreen': false,
    });
    Object.assign(window, {
      isTauri: true,
      nativeCalls: calls,
      __TAURI_INTERNALS__: {
        metadata: { currentWindow: { label: 'main' }, currentWebview: { label: 'main' } },
        transformCallback: () => nextId++,
        unregisterCallback: () => {},
        invoke: async (/** @type {string} */ command, /** @type {unknown} */ args) => {
          calls.push({ command, args });
          return answers[command] ?? null;
        },
      },
    });
  }, /** @type {const} */ ([system, start]));
}

/**
 * Lists the native commands that were called.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @returns {Promise<{ command: string, args: any }[]>} The calls in order.
 */
export function nativeCalls(page) {
  return page.evaluate(() => /** @type {any} */ (window).nativeCalls);
}
