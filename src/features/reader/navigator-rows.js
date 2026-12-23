/**
 * @file What the navigator lists: headings, and the pages inside the open ones.
 */

/**
 * @typedef {import('../../services/pdf/outline.js').Section} Section
 *
 * @typedef {object} Row
 * @property {string} key Stable for the same heading or page.
 * @property {number} level 1 for the outermost.
 * @property {string | null} parent Key of the row it is in.
 * @property {number} position Place among its siblings, from 1.
 * @property {number} count Number of its siblings and itself.
 * @property {Section | null} section The heading, or null for a page.
 * @property {number | null} page The page it goes to.
 * @property {boolean} hasInside Whether it can be opened.
 * @property {boolean} isOpen Whether what is inside follows.
 */

/**
 * @param {number | null} from First page.
 * @param {number | null} to Last page.
 * @returns {number[]} All pages from one to the other; none when one is missing.
 */
const pagesFrom = (from, to) =>
  from && to ? Array.from({ length: to - from + 1 }, (_, index) => from + index) : [];

/**
 * Lists the rows that can be seen.
 *
 * @param {Section[]} sections The main sections; empty when there are no headings.
 * @param {number} pageCount Pages of the document.
 * @param {ReadonlySet<string>} open Ids of the open sections.
 * @returns {Row[]} The rows from the top.
 */
export function listRows(sections, pageCount, open) {
  /**
   * @param {Section[]} siblings Sections of one level.
   * @param {number[]} pages Pages before them.
   * @param {string | null} parent Key of the row around them.
   * @param {number} level Their level.
   * @returns {Row[]} The rows.
   */
  const read = (siblings, pages, parent, level) => {
    const count = pages.length + siblings.length;
    /** @type {Row[]} */
    const rows = pages.map((page, index) => ({
      key: `${parent ?? ''}#${page}`,
      level,
      parent,
      position: index + 1,
      count,
      section: null,
      page,
      hasInside: false,
      isOpen: false,
    }));
    siblings.forEach((section, index) => {
      const own = pagesFrom(section.from, section.ownTo);
      const hasInside = own.length + section.children.length > 0;
      const isOpen = hasInside && open.has(section.id);
      rows.push({
        key: section.id,
        level,
        parent,
        position: pages.length + index + 1,
        count,
        section,
        page: section.from,
        hasInside,
        isOpen,
      });
      if (isOpen) rows.push(...read(section.children, own, section.id, level + 1));
    });
    return rows;
  };
  return read(sections, sections.length === 0 ? pagesFrom(1, pageCount) : [], null, 1);
}

/**
 * Lists only what fits a query: headings with these words, and the page with this number.
 *
 * @param {Section[]} all Every section in reading order.
 * @param {number} pageCount Pages of the document.
 * @param {string} query What is typed; not empty.
 * @returns {Row[]} The page first, then the headings, all on one level.
 */
export function filterRows(all, pageCount, query) {
  const page = pageOf(query, pageCount);
  const found = findSections(all, query);
  const count = found.length + (page ? 1 : 0);
  const row = { level: 1, parent: null, count, hasInside: false, isOpen: false };
  return [
    ...(page ? [{ ...row, key: `#${page}`, position: 1, section: null, page }] : []),
    ...found.map((section, index) => ({
      ...row,
      key: section.id,
      position: index + 1 + (page ? 1 : 0),
      section,
      page: section.from,
    })),
  ];
}

/**
 * Reads a page number.
 *
 * @param {string} query What is typed.
 * @param {number} pageCount Pages of the document.
 * @returns {number | null} The page, or null when there is no such page.
 */
export function pageOf(query, pageCount) {
  const page = /^\s*\d+\s*$/.test(query) ? Number(query) : 0;
  return page >= 1 && page <= pageCount ? page : null;
}

/**
 * Finds headings with some words, in any case.
 *
 * @param {Section[]} all Every section in reading order.
 * @param {string} query What is typed.
 * @returns {Section[]} Those that hold all of it.
 */
export function findSections(all, query) {
  const plain = (/** @type {string} */ text) => text.normalize('NFKC').toLocaleLowerCase();
  const words = plain(query).split(/\s+/).filter(Boolean);
  return all.filter(({ title, isBeginning }) => {
    const text = plain(title);
    return !isBeginning && words.every((word) => text.includes(word));
  });
}
