/**
 * @file Shows a document with its pages in another order, turned, cropped, or with pages of other files,
 * before anything is saved. What this gives looks like a document of PDF.js, so the viewer, the search and
 * everything else use it like any other.
 *
 * Every page has a lasting number: its place in the file as it was opened, or a number after the last
 * page when it was added. Marks keep that number wherever the page goes. A position is where a page is
 * now, from 1.
 */

/**
 * @typedef {import('./engine.js').Pdf} Pdf
 * @typedef {import('pdfjs-dist').PDFPageProxy} Page
 * @typedef {import('../native/marks.js').Placed} Placed
 * @typedef {import('../native/marks.js').Mark['rect']} Rect
 *
 * @typedef {object} Arrangement
 * @property {Pdf} base The document as it was opened.
 * @property {readonly Placed[]} order Its pages now.
 * @property {Map<number, number>} positions The position of each lasting number.
 */

/** @type {WeakMap<Pdf, Arrangement>} */
const arrangements = new WeakMap();

/**
 * Makes an object that has some properties of its own and all others of another one.
 *
 * @template {object} Target
 * @param {Target} target The other one.
 * @param {Partial<Record<keyof Target, unknown>>} own What is different.
 * @returns {Target} The object.
 */
function overlay(target, own) {
  return new Proxy(target, {
    get: (_, key) => {
      if (Object.hasOwn(own, key)) return own[/** @type {keyof Target} */ (key)];
      // PDF.js keeps private fields, which only the object itself can read.
      const value = Reflect.get(target, key, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
    set: (_, key, value) => Reflect.set(target, key, value, target),
  });
}

/**
 * Makes a page that says that it is somewhere else, or turned.
 *
 * @param {Page} page The page as its file has it.
 * @param {number} position Where it is now.
 * @param {number} turns Quarter turns to the right besides its own.
 * @param {Rect | undefined} crop The part that is shown, when it is another one than in its file.
 * @param {boolean} isForeign Whether it comes from another file.
 * @returns {Page} The page.
 */
function placePage(page, position, turns, crop, isForeign) {
  const rotate = (page.rotate + turns * 90) % 360;
  const getViewport = (/** @type {NonNullable<Parameters<Page['getViewport']>[0]>} */ options) =>
    page.getViewport({ ...options, rotation: options.rotation ?? rotate });
  /** @type {Partial<Record<keyof Page, unknown>>} */
  const own = {
    pageNumber: position,
    rotate,
    getViewport,
  };
  if (crop) {
    own.view = crop;
    own.getViewport = (/** @type {Parameters<typeof getViewport>[0]} */ options) => {
      const { userUnit, scale, rotation, constructor } = getViewport(options);
      // PDF.js does not export the maker of its viewports.
      const Viewport = /** @type {new (options: object) => ReturnType<Page['getViewport']>} */ (
        constructor
      );
      return new Viewport({ ...options, viewBox: crop, userUnit, scale, rotation });
    };
  }
  if (isForeign) {
    // The layers are those of its own file, and its links would lead into that.
    own.render = (/** @type {Parameters<Page['render']>[0]} */ options) =>
      page.render({ ...options, optionalContentConfigPromise: undefined });
    own.getAnnotations = async (/** @type {Parameters<Page['getAnnotations']>[0]} */ options) => {
      const annotations = await page.getAnnotations(options);
      return annotations.filter(({ subtype, url }) => subtype !== 'Link' || url);
    };
  }
  return overlay(page, own);
}

/**
 * Puts the pages of a document in an order.
 *
 * @param {Pdf} base The document as it was opened.
 * @param {readonly Placed[]} order The pages that it has now.
 * @param {(index: number) => Promise<{ page: Page, isForeign: boolean }>} openAdded Opens an added
 *   page, from 0 for the first one, and says if it comes from another file.
 * @returns {Pdf} The document with these pages.
 */
export function arrange(base, order, openAdded) {
  const positions = new Map(order.map(({ page }, index) => [page, index + 1]));
  const pdf = overlay(base, {
    numPages: order.length,
    getPage: async (/** @type {number} */ position) => {
      const placed = order[position - 1];
      if (!placed) throw new Error('Invalid page request.');
      const { page, isForeign } =
        placed.page > base.numPages
          ? await openAdded(placed.page - base.numPages - 1)
          : { page: await base.getPage(placed.page), isForeign: false };
      return placePage(page, position, placed.turns, placed.crop, isForeign);
    },
    getPageIndex: async (/** @type {any} */ reference) => {
      const position = positions.get((await base.getPageIndex(reference)) + 1);
      if (!position) throw new Error('The page was removed.');
      return position - 1;
    },
    cachedPageNumber: (/** @type {any} */ reference) =>
      positions.get(base.cachedPageNumber(reference) ?? 0) ?? null,
  });
  arrangements.set(pdf, { base, order, positions });
  return pdf;
}

/**
 * Gives the document as it was opened. What is remembered about a document belongs to that.
 *
 * @param {Pdf} pdf The document as it is shown.
 * @returns {Pdf} The document with the pages of its file.
 */
export function baseOf(pdf) {
  return arrangements.get(pdf)?.base ?? pdf;
}

/**
 * Finds the page at a position.
 *
 * @param {Pdf} pdf The document as it is shown.
 * @param {number} position From 1.
 * @returns {Placed} Its lasting number, its turns and what is shown of it.
 */
export function pageAt(pdf, position) {
  return arrangements.get(pdf)?.order[position - 1] ?? { page: position, turns: 0 };
}

/**
 * Finds where a page is.
 *
 * @param {Pdf} pdf The document as it is shown.
 * @param {number} page Its lasting number.
 * @returns {number | null} The position, or null when it was removed.
 */
export function positionOf(pdf, page) {
  const known = arrangements.get(pdf);
  return known ? (known.positions.get(page) ?? null) : page;
}
