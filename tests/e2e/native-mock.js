/**
 * @file Stands in for the native side in the browser tests.
 */
import { expect } from '@playwright/test';

/**
 * @typedef {{ name: string, bytes: Buffer }} TestFile
 */

/**
 * Makes the page believe it runs in the app. Every call is written to `window.nativeCalls`.
 *
 * @param {import('@playwright/test').Page} page The page, before it is opened.
 * @param {{ os: 'windows' | 'macos', arch: string }} system The system to pretend.
 * @param {object} [start] What differs in the answer of `load_settings`.
 * @param {object[]} [recent] The recent files.
 * @returns {Promise<void>} Resolves when the page is prepared.
 */
export async function pretendNative(page, system, start = {}, recent = []) {
  await page.addInitScript(([info, start, recent]) => {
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
    /** What `save_picture` got. @type {{ name: string, content: Uint8Array }[]} */
    const pictures = [];
    /** What `print_sheet` got, with how many pixels are dark and whether any has a colour. */
    /** @type {{ job: number, width: number, height: number, isTurned: boolean, dark: number, isGray: boolean }[]} */
    const sheets = [];
    const PAPERS = [
      { id: 9, name: 'A4', width: 595.3, height: 841.9 },
      { id: 11, name: 'A5', width: 419.5, height: 595.3 },
      { id: 1, name: 'Letter', width: 612, height: 792 },
    ];
    /** What `pick_material` gives. */
    let material = { documents: /** @type {object[]} */ ([]), failures: [] };
    /** The file that new documents show. */
    let newFile = /** @type {Uint8Array} */ (new Uint8Array());
    /** Every file that was made, as `openNew` made it. @type {Map<number, { name: string, bytes: Uint8Array }>} */
    const made = new Map();
    const openNew = (/** @type {string} */ name, bytes = newFile) => {
      files.set(nextId, { name, bytes });
      made.set(nextId, { name, bytes });
      return { documents: [{ id: nextId++, name, size: bytes.length }], failures: [] };
    };
    /**
     * Unsaved work, by its number. It is still there when the page is loaded again, as after a crash.
     *
     * @type {Record<string, any>}
     */
    const work = JSON.parse(sessionStorage.getItem('work') ?? '{}');
    /** The number of the work on each document. @type {Map<number, string>} */
    const workOf = new Map();
    const storeWork = () => sessionStorage.setItem('work', JSON.stringify(work));
    const pack = (/** @type {Uint8Array} */ bytes) =>
      btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
    const unpack = (/** @type {string} */ text) =>
      Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
    const packFile = (/** @type {number} */ id) => {
      const file = files.get(id);
      return { name: file?.name ?? '', bytes: pack(file?.bytes ?? new Uint8Array()) };
    };
    const openPacked = (/** @type {{ name: string, bytes: string }} */ { name, bytes }) =>
      /** @type {any} */ (openNew(name, unpack(bytes)).documents[0]);
    /** What `add_picture` got. @type {{ document: number, id: string, bytes: Uint8Array }[]} */
    const added = [];
    /** What `read_marks` finds in each file. */
    /** @type {Record<string, object>} */
    const readings = {};
    const UNPROTECTED = {
      encryption: 'none',
      needsPassword: false,
      permissions: { print: true, copy: true, comment: true, fill: true, change: true },
      isOwner: true,
      mayChange: true,
    };
    /** What `inspect_protection` finds in each file, and the password for the permissions. */
    /** @type {Record<string, any>} */
    const protections = {};
    /** Pages that `redact_document` cannot clean, and the file that it makes. */
    /** @type {number[]} */
    const hardPages = [];
    /** @type {Uint8Array | null} */
    let redactedFile = null;
    let listed = /** @type {any[]} */ (recent).map((item) => ({ isStarred: false, ...item }));
    const answers = /** @type {Record<string, unknown>} */ ({
      app_info: { version: '0.1.0', ...info },
      load_settings: {
        settings: {
          theme: 'system',
          reduceMotion: false,
          spacing: 'comfortable',
          pageArea: 'theme',
          firstZoom: 'auto',
          firstLayout: 'continuous',
          continueReading: true,
          showLinks: false,
          askLinks: true,
          rememberFiles: true,
          showPreviews: true,
          recentAsList: false,
          keepUnsaved: true,
          // The question at the first start is answered; a test for it says null.
          checkUpdates: false,
          betaUpdates: false,
          skippedUpdate: null,
          commentName: '',
          print: {
            printer: null,
            copies: 1,
            sides: 'printer',
            paper: 'printer',
            direction: 'auto',
            size: 'fit',
            content: 'comments',
            perSheet: 1,
            isGray: false,
          },
        },
        notice: null,
        dataFolder: '/data',
        logFile: '/logs/ph-reader.log',
        accountName: 'Test Person',
        ...start,
      },
      load_updates: { checkedAt: null, found: null, history: [] },
      start_documents: { documents: [], failures: [] },
      handed_documents: { documents: [], failures: [] },
      // No picture is chosen.
      pick_picture: new ArrayBuffer(0),
      'plugin:menu|new': [1, 'menu'],
      'plugin:window|is_fullscreen': false,
    });
    /** @type {Record<string, (args: any, headers?: any) => unknown>} */
    const commands = {
      recent_documents: () => {
        const open = new Map([...files].map(([id, { name }]) => [name, id]));
        return listed.map((item) => ({ ...item, documentId: open.get(item.name) ?? null }));
      },
      add_picture: (bytes, { picture }) => {
        added.push({ ...JSON.parse(picture), bytes });
        return null;
      },
      read_picture: ({ document, picture }) =>
        added.find((item) => item.document === document && item.id === picture)?.bytes.slice()
          .buffer,
      keep_work: ({ id, files: sources, edits, summary }) => {
        const number = workOf.get(id) ?? String(Object.keys(work).length + 1);
        workOf.set(id, number);
        const pictures = added
          .filter(({ document }) => document === id)
          .map((item) => ({ ...item, bytes: pack(item.bytes) }));
        const keptAt = new Date().toISOString();
        const about = { ...packFile(id), sources: sources.map(packFile), pictures };
        work[number] = { ...about, edits, summary, keptAt };
        storeWork();
        return null;
      },
      forget_work: ({ id }) => {
        delete work[workOf.get(id) ?? ''];
        workOf.delete(id);
        storeWork();
        return null;
      },
      list_work: () =>
        Object.entries(work)
          .map(([number, { name, keptAt, summary }]) => ({
            number: Number(number),
            name,
            keptAt,
            summary,
          }))
          .sort((a, b) => b.keptAt.localeCompare(a.keptAt)),
      restore_work: ({ number }) => {
        const { sources, pictures, edits, ...file } = work[number];
        const other = [...files].find(([, { name }]) => name === file.name)?.[0] ?? null;
        const document = openPacked(file);
        const { id } = document;
        workOf.set(id, String(number));
        const about = pictures.map((/** @type {any} */ item) => {
          added.push({ ...item, document: id, bytes: unpack(item.bytes) });
          return item;
        });
        return { document, sources: sources.map(openPacked), pictures: about, edits, other };
      },
      discard_work: ({ numbers }) => {
        for (const number of numbers) delete work[number];
        storeWork();
        return null;
      },
      star_recent: ({ id, isStarred }) => {
        listed = listed.map((item) => (item.id === id ? { ...item, isStarred } : item));
        return null;
      },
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
      // A file that only gives pages is another one, even when it is open as a document.
      pick_sources: () => ({
        ...chosen,
        documents: chosen.documents.map((/** @type {any} */ document) => {
          const file = files.get(document.id);
          if (!file) return document;
          files.set(nextId, { ...file });
          return { ...document, id: nextId++ };
        }),
      }),
      // The new file shows the same as the first source.
      collect_pages: ({ sources, name }) => {
        const file = files.get(sources[0].source.id);
        if (!file) throw { code: 'INTERNAL', message: 'not open' };
        files.set(nextId, { ...file, name });
        return { documents: [{ id: nextId++, name, size: file.bytes.length }], failures: [] };
      },
      divide_document: () => [2, 1],
      parts_folder: ({ isChoosing }) => (isChoosing ? 'Reports' : 'Documents'),
      split_document: ({ parts }) => parts.map((/** @type {any} */ part) => part.name),
      inspect_protection: ({ id, password }) => {
        const found = protections[files.get(id)?.name ?? ''];
        if (!found) return UNPROTECTED;
        if (found.needsPassword && !password) return null;
        const isOwner = password === found.owner;
        return { ...found, isOwner, mayChange: isOwner || found.mayChange };
      },
      protect_document: ({ source, name }) => {
        const file = files.get(source.id);
        if (!file) throw { code: 'INTERNAL', message: 'not open' };
        files.set(nextId, { ...file, name });
        return { documents: [{ id: nextId++, name, size: file.bytes.length }], failures: [] };
      },
      read_fonts: () => [],
      describe_document: ({ source, name }) => openNew(name, files.get(source.id)?.bytes),
      // The new file shows the same as the old one, and a test can make pages need pictures.
      redact_document: ({ source, redaction, name }) => {
        const needsPictures = hardPages.filter(
          (page) => !redaction.flat.some((/** @type {any} */ flat) => flat.page === page),
        );
        const nothing = { documents: [], failures: [] };
        if (needsPictures.length > 0) return { opened: nothing, removed: null, needsPictures };
        const file = files.get(source.id);
        if (!file) throw { code: 'INTERNAL', message: 'not open' };
        files.set(nextId, { bytes: redactedFile ?? file.bytes, name });
        const removed = {
          letters: 8,
          pictures: 1,
          drawings: 0,
          annotations: 0,
          samePictureOn: [],
        };
        const document = { id: nextId++, name, size: files.get(nextId - 1)?.bytes.length };
        return { opened: { documents: [document], failures: [] }, removed, needsPictures: [] };
      },
      // Two lines on every page, the second one a paragraph of its own. A test can answer otherwise.
      recognize_page: (_, { page }) => {
        const { width, height } = JSON.parse(page);
        const words = (/** @type {string[]} */ texts) =>
          texts.map((text, index) => ({
            text,
            from: index / texts.length,
            to: (index + 0.9) / texts.length,
            confidence: 94,
          }));
        const line = (/** @type {number} */ y, /** @type {string[]} */ texts) => ({
          start: [width * 0.1, height * y],
          end: [width * 0.6, height * y],
          height: height * 0.02,
          isFirst: true,
          words: words(texts),
        });
        return [line(0.5, ['Water', 'report']), line(0.6, ['Second', 'paragraph'])];
      },
      save_recognized: ({ source, name }) => {
        const file = files.get(source.id);
        if (!file) throw { code: 'INTERNAL', message: 'not open' };
        files.set(nextId, { ...file, name });
        const document = { id: nextId++, name, size: file.bytes.length };
        return { documents: [document], failures: [], file: document.id };
      },
      save_text: ({ name }) => ({ name, file: 1 }),
      save_picture: (content, { about }) => {
        const { name } = JSON.parse(about);
        pictures.push({ name, content });
        const ending = content[0] === 0x89 ? 'png' : 'jpg';
        return { name: `${name}.${ending}`, file: pictures.length };
      },
      show_file: () => null,
      // The numbers of new documents and of new files are the same here.
      open_file: ({ file }) => {
        const { name, bytes } = made.get(file) ?? {};
        return openNew(name ?? '', bytes);
      },
      list_printers: () => [
        { name: 'Office Laser 2F', isDefault: true, state: 'ready' },
        { name: 'Old Inkjet', isDefault: false, state: 'offline' },
      ],
      describe_printer: ({ printer, paper }) => {
        const isOffice = printer === 'Office Laser 2F';
        return {
          papers: PAPERS,
          paper: paper ?? 9,
          margins: { left: 12, top: 12, right: 12, bottom: 12 },
          hasBothSides: isOffice,
          sides: isOffice ? 'longEdge' : 'one',
          mostCopies: isOffice ? 99 : 1,
        };
      },
      start_printing: () => 1,
      print_sheet: (pixels, { sheet }) => {
        let dark = 0;
        let isGray = true;
        for (let at = 0; at < pixels.length; at += 4) {
          if (pixels[at] < 128) dark++;
          if (pixels[at] !== pixels[at + 1] || pixels[at] !== pixels[at + 2]) isGray = false;
        }
        const about = JSON.parse(sheet);
        if (pixels.length !== about.width * about.height * 4) {
          throw { code: 'INTERNAL', message: 'not complete' };
        }
        sheets.push({ ...about, dark, isGray });
        return null;
      },
      end_printing: () => null,
      open_printer_settings: () => null,
      // A test adds what was chosen with `setMaterial`.
      pick_material: () => material,
      create_document: ({ name }) => openNew(name),
      shrink_document: ({ source, name }) => ({
        opened: openNew(name, files.get(source.id)?.bytes),
        before: 4_200_000,
        after: 2_100_000,
      }),
      find_office: () => true,
      convert_office: ({ name }) => {
        const opened = openNew(name);
        return { ...opened, file: opened.documents[0]?.id ?? null };
      },
      stop_office: () => null,
      read_marks: ({ id }) => ({
        marks: [],
        isSigned: false,
        stamps: [],
        wider: [],
        labels: [],
        ...(readings[files.get(id)?.name ?? ''] ?? {}),
      }),
      // A test can give another answer.
      find_words: () => 'seen',
      preview_document: ({ id }) => {
        const file = files.get(id);
        if (!file) throw { code: 'INTERNAL', message: 'not open' };
        files.set(nextId, file);
        return { id: nextId++, name: file.name, size: file.bytes.length };
      },
      save_document: ({ id, isCopy }) => {
        const file = files.get(id);
        if (!file) throw { code: 'INTERNAL', message: 'not open' };
        if (isCopy) file.name = file.name.replace('.pdf', ' (copy).pdf');
        return { id, name: file.name, size: file.bytes.length };
      },
      remember_document: ({ id, pageCount, isProtected, previews }) => {
        const name = files.get(id)?.name ?? '';
        const openedAt = new Date().toISOString();
        const isMissing = false;
        const known = listed.find((item) => item.name === name);
        const file = {
          id: known?.id ?? nextId++,
          name,
          pageCount,
          isProtected,
          isMissing,
          isStarred: known?.isStarred ?? false,
          previews,
        };
        const others = listed.filter((item) => item !== known);
        listed = [{ ...file, openedAt }, ...others];
        return null;
      },
      open_recent: ({ id }) => {
        const { name } = listed.find((item) => item.id === id);
        const [key, file] = [...files].find(([, file]) => file.name === name) ?? [];
        return key && file
          ? { documents: [{ id: key, name, size: file.bytes.length }], failures: [] }
          : { documents: [], failures: [{ name, code: 'FILE_NOT_FOUND' }] };
      },
      locate_recent: ({ id }) => {
        listed = listed.filter((item) => item.id !== id);
        return chosen;
      },
      clear_recent: () => {
        listed = [];
        return null;
      },
      'plugin:event|listen': ({ event, handler }) => {
        listeners.set(event, handler);
        return handler;
      },
    };
    Object.assign(window, {
      isTauri: true,
      nativeCalls: calls,
      nativeFiles: files,
      nativeReadings: readings,
      nativeProtections: protections,
      nativeHardPages: hardPages,
      setRedactedFile: (/** @type {string} */ base64) => {
        redactedFile = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      },
      // Lets a test answer in another way.
      nativeCommands: commands,
      nativePictures: pictures,
      nativeSheets: sheets,
      // Sets what the file dialog for a new document gives, and what that document shows.
      setMaterial: (
        /** @type {{ name: string, bytes: Uint8Array }[]} */ given,
        /** @type {Uint8Array} */ made,
      ) => {
        newFile = made;
        const documents = given.map(({ name, bytes }) => {
          files.set(nextId, { name, bytes });
          return { id: nextId++, name, size: bytes.length };
        });
        material = { documents, failures: [] };
      },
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
        invoke: async (
          /** @type {string} */ command,
          /** @type {unknown} */ args,
          /** @type {{ headers?: Record<string, string> } | undefined} */ options,
        ) => {
          // A picture of a page is large, and nobody looks at it here.
          const isPicture = ['recognize_page', 'save_picture', 'print_sheet'].includes(command);
          calls.push({ command, args: isPicture ? options?.headers : args });
          return commands[command]?.(args, options?.headers) ?? answers[command] ?? null;
        },
      },
      __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener: () => {} },
    });
  }, /** @type {const} */ ([system, start, recent]));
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
 * Opens the app and waits until it has started. Keys and dropped files before that are lost, because
 * nothing listens yet.
 *
 * @param {import('@playwright/test').Page} page The page, after `pretendNative`.
 * @returns {Promise<void>} Resolves when the app can be used.
 */
export async function openApp(page) {
  await page.goto('/');
  // The app begins to listen for dropped files together with everything else.
  await expect
    .poll(async () => (await nativeCalls(page)).map(({ command }) => command))
    .toContain('plugin:event|listen');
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

/**
 * Opens a section of Settings with the keyboard and the list at the left.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @param {string} name The name of the section.
 */
export async function openSettings(page, name) {
  await page.keyboard.press('Control+,');
  await page
    .getByRole('navigation', { name: 'Sections of Settings' })
    .getByRole('button', { name })
    .click();
  // The heading takes the focus a moment later, and a key that comes before it would go there.
  await expect(page.getByRole('heading', { name, exact: true })).toBeFocused();
}
