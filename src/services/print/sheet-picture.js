/**
 * @file Draws one side of paper with its pages, for the preview and for the printer alike.
 */
import { drawPage, pageSize, removeColors, sizeOf } from '../export/page-pictures.js';
import { layOut } from './layout.js';

/**
 * @typedef {import('../pdf/engine.js').Pdf} Pdf
 * @typedef {import('./layout.js').Arrangement} Arrangement
 * @typedef {import('./layout.js').Layout} Layout
 *
 * @typedef {object} Content What is printed of the pages.
 * @property {boolean} hasComments Whether comments and highlights are. Fields of forms always are.
 * @property {boolean} isGray Whether colours become shades of grey.
 */

/**
 * Finds out where the pages of a side lie.
 *
 * @param {Pdf} pdf The document with its changes.
 * @param {readonly number[]} pages The pages, from 1.
 * @param {Arrangement} arrangement How they are put on paper.
 * @returns {Promise<Layout>} The side.
 */
export async function layOutPages(pdf, pages, arrangement) {
  return layOut(await Promise.all(pages.map((page) => pageSize(pdf, page))), arrangement);
}

/**
 * Draws a side of paper from edge to edge.
 *
 * @param {Pdf} pdf The document with its changes.
 * @param {readonly number[]} pages The pages on it, from 1.
 * @param {Layout} layout Where they are.
 * @param {Content} content What is printed.
 * @param {number} dpi Pixels for each inch of paper. Very large paper gets fewer.
 * @param {AbortSignal} signal Stops it.
 * @returns {Promise<CanvasRenderingContext2D>} The picture. Set the width of its canvas to 0 when it is
 *   not needed any more.
 * @throws {Error} When a page cannot be drawn, or the signal stopped it.
 */
export async function drawSheet(pdf, pages, layout, { hasComments, isGray }, dpi, signal) {
  const size = sizeOf(layout, dpi);
  const scale = size.dpi / 72;
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width: size.width, height: size.height });
  const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
  if (!context) throw new Error('There is no space for the picture of the sheet');
  try {
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);
    for (const [index, { x, y, width, height }] of layout.places.entries()) {
      const number = /** @type {number} */ (pages[index]);
      const page = await pageSize(pdf, number);
      const { canvas: picture } = await drawPage(
        pdf,
        number,
        (size.dpi * width) / page.width,
        { hasComments },
        signal,
      );
      context.drawImage(picture, x * scale, y * scale, width * scale, height * scale);
      // Frees its memory now and not some time later.
      picture.width = 0;
    }
    if (isGray) removeColors(context);
    return context;
  } catch (error) {
    canvas.width = 0;
    throw error;
  }
}
