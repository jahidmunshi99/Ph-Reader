/**
 * @file Reads a choice of pages such as "1-5, 8".
 */

/**
 * Finds the chosen pages. Each page comes once, in the order of the document.
 *
 * @param {string} text What the person typed.
 * @param {number} count Pages of the document.
 * @returns {number[] | null} The pages, from 1, or null when it cannot be understood or a page does
 *   not exist.
 */
export function readPageRanges(text, count) {
  /** @type {Set<number>} */
  const pages = new Set();
  const parts = text.split(/[,;]/).map((part) => part.trim());
  for (const part of parts.filter(Boolean)) {
    const found = /^(\d+)(?:\s*[-–]\s*(\d+))?$/.exec(part);
    if (!found) return null;
    const from = Number(found[1]);
    const to = Number(found[2] ?? from);
    if (from < 1 || to < from || to > count) return null;
    for (let page = from; page <= to; page++) pages.add(page);
  }
  return pages.size > 0 ? [...pages].sort((a, b) => a - b) : null;
}
