/**
 * @file How a document is shown. Kept apart from the viewer, so that the window can know it without
 * loading PDF.js.
 */

/**
 * @typedef {'single' | 'continuous' | 'two'} Layout How pages are placed.
 * @typedef {number | 'auto' | 'page-width' | 'page-fit'} Zoom A factor (1 is 100 %) or a rule that
 *   follows the window. `auto` is the width of the window up to 125 %.
 * @typedef {{ page: number, left: number, top: number }} Place A page and a point on it, in PDF units.
 *
 * @typedef {object} View What a document looks like now. Kept when its tab is not shown.
 * @property {Layout} layout How pages are placed.
 * @property {Zoom} zoom What the person chose.
 * @property {number} scale The factor that is shown.
 * @property {number} rotation 0, 90, 180 or 270 degrees clockwise. Changes only the view.
 * @property {number} page The current page, from 1.
 * @property {Place | null} place Where on the page, or null for its beginning.
 */

/**
 * Gives the view of a document that was just opened.
 *
 * @param {import('../native/settings.js').Settings} settings What the person chose for new documents.
 * @returns {View} The view, at the first page.
 */
export function firstView({ firstZoom, firstLayout }) {
  return {
    layout: firstLayout,
    zoom: firstZoom === 'actual' ? 1 : firstZoom,
    scale: 1,
    rotation: 0,
    page: 1,
    place: null,
  };
}

export const SMALLEST_SCALE = 0.1;
export const LARGEST_SCALE = 10;
