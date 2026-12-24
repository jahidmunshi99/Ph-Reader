/**
 * @file Reads and writes choices of pages such as "1–5, 8", and divides a document into parts.
 */

/**
 * Reads one page or one range.
 *
 * @param {string} text Such as `4`, `1-5` or `9-end`.
 * @param {number} count Pages of the document.
 * @returns {[number, number] | null} The first and the last page, or null when it cannot be understood
 *   or a page does not exist.
 */
function readRange(text, count) {
  const found = /^(\d+)(?:\s*[-–]\s*(\d+|end))?$/i.exec(text);
  if (!found) return null;
  const from = Number(found[1]);
  const to = found[2]?.toLowerCase() === 'end' ? count : Number(found[2] ?? from);
  return from < 1 || to < from || to > count ? null : [from, to];
}

/**
 * Lists the pages from one to another.
 *
 * @param {number} from The first.
 * @param {number} to The last.
 * @returns {number[]} All of them.
 */
export function pagesBetween(from, to) {
  return Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index);
}

/**
 * Reads parts of a document, one for each range.
 *
 * @param {string} text What the person typed, such as `1–3, 4, 9–end`.
 * @param {number} count Pages of the document.
 * @returns {number[][] | null} The pages of each part, or null when it cannot be understood or a page
 *   does not exist.
 */
export function readPageParts(text, count) {
  const ranges = text
    .split(/[,;]/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => readRange(part, count));
  if (ranges.length === 0) return null;
  const parts = ranges.flatMap((range) => (range ? [pagesBetween(...range)] : []));
  return parts.length === ranges.length ? parts : null;
}

/**
 * Finds the chosen pages. Each page comes once, in the order of the document.
 *
 * @param {string} text What the person typed.
 * @param {number} count Pages of the document.
 * @returns {number[] | null} The pages, from 1, or null when it cannot be understood or a page does
 *   not exist.
 */
export function readPageRanges(text, count) {
  const parts = readPageParts(text, count);
  return parts && [...new Set(parts.flat())].sort((a, b) => a - b);
}

/**
 * Writes pages the short way.
 *
 * @param {readonly number[]} pages Pages in order.
 * @returns {string} For example `5–6, 40–42`.
 */
export function writePageRanges(pages) {
  /** @type {[number, number][]} */
  const ranges = [];
  for (const page of pages) {
    const last = ranges.at(-1);
    if (last && last[1] === page - 1) last[1] = page;
    else ranges.push([page, page]);
  }
  return ranges.map(([from, to]) => (from === to ? from : `${from}–${to}`)).join(', ');
}

/**
 * Divides a document before some of its pages.
 *
 * @param {readonly number[]} starts First pages of the parts, in any order. Page 1 is always one.
 * @param {number} count Pages of the document.
 * @returns {number[][]} The pages of each part.
 */
export function divideAt(starts, count) {
  const first = [...new Set([1, ...starts])].sort((a, b) => a - b);
  return first.map((from, index) => pagesBetween(from, (first[index + 1] ?? count + 1) - 1));
}
