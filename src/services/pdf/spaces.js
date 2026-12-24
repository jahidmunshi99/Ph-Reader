/**
 * @file The sizes of the pages of a document.
 */
import { pageAt } from './arranged.js';

/** @typedef {import('../stamps/layout.js').Space} Space */

/**
 * Reads what is shown of a page.
 *
 * @param {import('./engine.js').Pdf} pdf The document as it is shown.
 * @param {number} position The page, from 1.
 * @returns {Promise<Space>} The page.
 */
export async function readSpace(pdf, position) {
  const { view, rotate } = await pdf.getPage(position);
  const box = /** @type {import('../native/marks.js').Mark['rect']} */ (view);
  return { page: pageAt(pdf, position).page, position, box, turns: rotate / 90 };
}

/**
 * Reads what is shown of every page.
 *
 * @param {import('./engine.js').Pdf} pdf The document as it is shown.
 * @returns {Promise<Space[]>} The pages in their order.
 */
export async function readSpaces(pdf) {
  const spaces = [];
  for (let position = 1; position <= pdf.numPages; position++) {
    spaces.push(await readSpace(pdf, position));
  }
  return spaces;
}
