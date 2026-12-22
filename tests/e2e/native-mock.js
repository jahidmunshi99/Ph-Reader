/**
 * @file Stands in for the native side in the browser tests.
 */

/**
 * Makes the page believe it runs in the app. Every call is written to `window.nativeCalls`.
 *
 * @param {import('@playwright/test').Page} page The page, before it is opened.
 * @param {{ os: 'windows' | 'macos', arch: string }} system The system to pretend.
 * @returns {Promise<void>} Resolves when the page is prepared.
 */
export async function pretendNative(page, system) {
  await page.addInitScript((info) => {
    /** @type {{ command: string, args: any }[]} */
    const calls = [];
    let nextId = 1;
    const answers = /** @type {Record<string, unknown>} */ ({
      app_info: { version: '0.1.0', ...info },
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
  }, system);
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
