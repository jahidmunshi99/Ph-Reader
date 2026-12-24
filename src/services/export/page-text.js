/**
 * @file Reads the text of pages for a file with nothing but words.
 */
import { writePage } from './plain-text.js';

/**
 * Reads the text of a page.
 *
 * @param {import('../pdf/engine.js').Pdf} pdf The document.
 * @param {number} position The page, from 1.
 * @returns {Promise<string>} Its lines; empty when it has no text, as a scan.
 * @throws {Error} When the page cannot be read.
 */
export async function readPlainText(pdf, position) {
  const page = await pdf.getPage(position);
  const { items } = await page.getTextContent();
  return writePage(items.flatMap((item) => ('str' in item ? [item] : [])));
}
