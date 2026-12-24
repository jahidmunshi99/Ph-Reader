/**
 * @file Writes the text of a page as plain text, with its lines and paragraphs. Without PDF.js, so
 * that it can be tested alone.
 */

/**
 * @typedef {object} Item A piece of text as PDF.js gives it.
 * @property {string} str Its letters.
 * @property {number[]} transform Where it is: the last two numbers are its place.
 * @property {number} height Height of its letters.
 * @property {boolean} hasEOL Whether a line ends with it.
 */

/** A paragraph begins when the distance to the line above is larger than this many letters. */
const PARAGRAPH = 1.75;

/**
 * Writes the text of a page.
 *
 * @param {readonly Item[]} items Its pieces, in their order in the file.
 * @returns {string} The lines, with an empty one between paragraphs. Empty when there is no text.
 */
export function writePage(items) {
  /** @type {{ text: string, y: number | null, height: number }[]} */
  const lines = [];
  let line = { text: '', y: /** @type {number | null} */ (null), height: 0 };
  for (const { str, transform, height, hasEOL } of items) {
    if (str.trim() !== '' && line.y === null) {
      const [, b = 0, , , , y = 0] = transform;
      // Text that does not lie on its line says nothing about paragraphs.
      line.y = b === 0 ? y : null;
      line.height = height;
    }
    line.text += str;
    if (hasEOL) {
      lines.push(line);
      line = { text: '', y: null, height: 0 };
    }
  }
  lines.push(line);

  let result = '';
  /** @type {typeof line | null} */
  let above = null;
  for (const next of lines) {
    const text = next.text.trimEnd();
    if (text === '') continue;
    if (above) {
      const gap = above.y !== null && next.y !== null ? Math.abs(above.y - next.y) : 0;
      result += gap > PARAGRAPH * Math.max(above.height, next.height) ? '\n\n' : '\n';
    }
    result += text;
    above = next;
  }
  return result;
}

/**
 * Joins the texts of pages.
 *
 * @param {readonly { page: number, text: string }[]} pages The pages.
 * @param {((page: number) => string) | null} title Writes a line that is put before each page; without
 *   it the pages follow each other.
 * @returns {string} The text of the file. Pages without text are left out.
 */
export function joinPages(pages, title) {
  const texts = pages
    .filter(({ text }) => text !== '')
    .map(({ page, text }) => (title ? `${title(page)}\n\n${text}` : text));
  return texts.length > 0 ? `${texts.join('\n\n')}\n` : '';
}
