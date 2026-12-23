/**
 * @file Stands in for the native side in the browser tests.
 */

/**
 * @typedef {{ name: string, bytes: Buffer }} TestFile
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
    // The app does the same, see `freezePrototype` in `tauri.conf.json`.
    Object.freeze(Object.prototype);
    /** @type {{ command: string, args: any }[]} */
    const calls = [];
    /** @type {Map<number, (message: any) => void>} */
    const callbacks = new Map();
    /** @type {Map<string, number>} */
    const listeners = new Map();
    /** @type {Map<number, { name: string, bytes: Uint8Array }>} */
    const files = new Map();
    /** @type {{ documents: object[], failures: object[] }} */
    let chosen = { documents: [], failures: [] };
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
      start_documents: { documents: [], failures: [] },
      'plugin:menu|new': [1, 'menu'],
      'plugin:window|is_fullscreen': false,
    });
    /** @type {Record<string, (args: any) => unknown>} */
    const commands = {
      pick_documents: () => chosen,
      read_document: ({ id, begin, end }) => {
        const file = files.get(id);
        if (!file) throw { code: 'FILE_UNREADABLE', message: 'gone' };
        return file.bytes.slice(begin, end).buffer;
      },
      close_document: ({ id }) => {
        files.delete(id);
        return null;
      },
      save_attachment: () => true,
      'plugin:event|listen': ({ event, handler }) => {
        listeners.set(event, handler);
        return handler;
      },
    };
    Object.assign(window, {
      isTauri: true,
      nativeCalls: calls,
      nativeFiles: files,
      // Sets what the file dialog gives.
      setChosenFiles: (
        /** @type {{ name: string, base64: string }[]} */ given,
        /** @type {object[]} */ failures,
      ) => {
        const documents = given.map(({ name, base64 }) => {
          const known = [...files].find(([, file]) => file.name === name);
          if (known) return { id: known[0], name, size: known[1].bytes.length };
          const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
          const id = nextId++;
          files.set(id, { name, bytes });
          return { id, name, size: bytes.length };
        });
        chosen = { documents, failures };
        return chosen;
      },
      sendNativeEvent: (/** @type {string} */ event, /** @type {unknown} */ payload) =>
        callbacks.get(listeners.get(event) ?? 0)?.({ event, id: 0, payload }),
      __TAURI_INTERNALS__: {
        metadata: { currentWindow: { label: 'main' }, currentWebview: { label: 'main' } },
        transformCallback: (/** @type {(message: any) => void} */ callback) => {
          callbacks.set(nextId, callback);
          return nextId++;
        },
        unregisterCallback: (/** @type {number} */ id) => callbacks.delete(id),
        invoke: async (/** @type {string} */ command, /** @type {unknown} */ args) => {
          calls.push({ command, args });
          return commands[command]?.(args) ?? answers[command] ?? null;
        },
      },
      __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener: () => {} },
    });
  }, /** @type {const} */ ([system, start]));
}

/**
 * Sets what the file dialog gives next.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @param {TestFile[]} files The files.
 * @param {{ name: string, code: string }[]} [failures] Files that cannot be opened.
 * @returns {Promise<any>} The answer that the dialog will give.
 */
export function chooseFiles(page, files, failures = []) {
  const given = files.map(({ name, bytes }) => ({ name, base64: bytes.toString('base64') }));
  return page.evaluate(
    ([given, failures]) => /** @type {any} */ (window).setChosenFiles(given, failures),
    /** @type {const} */ ([given, failures]),
  );
}

/**
 * Opens files with Ctrl+O.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @param {...TestFile} files The files.
 * @returns {Promise<void>} Resolves when the keys were pressed.
 */
export async function openFiles(page, ...files) {
  await chooseFiles(page, files);
  await page.keyboard.press('Control+o');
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
