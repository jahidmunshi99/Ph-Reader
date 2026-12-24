/**
 * @file Documents with their pages in another order.
 */
import { expect, it } from 'vitest';
import { arrange, baseOf, pageAt, positionOf } from './arranged.js';

/** Like the classes of PDF.js, which keep what they know in private fields. */
class Page {
  #words;
  /**
   * @param {string} words What it says.
   * @param {number} rotate How it is turned.
   */
  constructor(words, rotate = 0) {
    this.#words = words;
    this.rotate = rotate;
    this.pageNumber = 99;
  }
  /** @returns {string} What it says. */
  get words() {
    return this.#words;
  }
  read() {
    return this.#words;
  }
  /**
   * @param {object} options How to show it.
   * @returns {object} These, with the turn.
   */
  getViewport(options) {
    return { rotation: this.rotate, ...options };
  }
  async getAnnotations() {
    return [{ subtype: 'Link', url: 'https://example.org' }, { subtype: 'Link' }, { subtype: 'X' }];
  }
}

const base = /** @type {any} */ ({
  numPages: 3,
  getPage: async (/** @type {number} */ number) =>
    new Page(`page ${number}`, number === 2 ? 270 : 0),
  getPageIndex: async (/** @type {number} */ reference) => reference - 1,
  cachedPageNumber: (/** @type {number} */ reference) => reference,
});
const order = [
  { page: 5, turns: 0 },
  { page: 2, turns: 1 },
  { page: 1, turns: 2 },
];
const pdf = arrange(base, order, async (index) => ({
  page: /** @type {any} */ (new Page(`added ${index}`)),
  isForeign: true,
}));

it('gives the pages in their new order and turned', async () => {
  const pages = /** @type {any[]} */ (await Promise.all([1, 2, 3].map((at) => pdf.getPage(at))));
  expect(pdf.numPages).toBe(3);
  expect(pages.map((page) => page.read())).toEqual(['added 1', 'page 2', 'page 1']);
  expect(pages.map((page) => page.words)).toEqual(['added 1', 'page 2', 'page 1']);
  expect(pages.map((page) => page.pageNumber)).toEqual([1, 2, 3]);
  expect(pages.map((page) => page.rotate)).toEqual([0, 0, 180]);
  expect(pages[2].getViewport({ scale: 2 })).toEqual({ rotation: 180, scale: 2 });
  expect(pages[2].getViewport({ rotation: 90 })).toEqual({ rotation: 90 });
  await expect(pdf.getPage(4)).rejects.toThrow();
});

it('leads links to the pages where they are now', async () => {
  expect(await pdf.getPageIndex(/** @type {any} */ (1))).toBe(2);
  await expect(pdf.getPageIndex(/** @type {any} */ (3))).rejects.toThrow();
  expect(pdf.cachedPageNumber(/** @type {any} */ (2))).toBe(2);
  expect(pdf.cachedPageNumber(/** @type {any} */ (3))).toBe(null);
  // Links of a page from another file would lead somewhere else here.
  expect(await (await pdf.getPage(1)).getAnnotations()).toHaveLength(2);
  expect(await (await pdf.getPage(2)).getAnnotations()).toHaveLength(3);
});

it('knows the lasting numbers', () => {
  expect(baseOf(pdf)).toBe(base);
  expect(baseOf(base)).toBe(base);
  expect(pageAt(pdf, 1)).toEqual({ page: 5, turns: 0 });
  expect(pageAt(base, 2)).toEqual({ page: 2, turns: 0 });
  expect([positionOf(pdf, 5), positionOf(pdf, 3), positionOf(base, 3)]).toEqual([1, null, 3]);
});
