/**
 * @file Works out what cropping cuts off. The person thinks in margins of the page as they see it; the
 * file has a box in the units of the page.
 */
import { upright } from '../stamps/layout.js';

/**
 * @typedef {import('../native/marks.js').Mark['rect']} Rect
 * @typedef {import('../../stores/organize-store.js').Margins} Margins
 */

/** The shortest side of a cropped page in points, about 5 mm. */
export const SHORTEST = 14;
/** Points in a millimetre. */
export const MILLIMETRE = 72 / 25.4;
/** Sides that differ by less are the same; files round their numbers. */
const SAME = 0.05;
/** Width of the picture in which the content is looked for, in pixels. */
const LOOK = 500;
/** Free space that stays around the content, in points. */
const AROUND = 6;
/** Lighter colours, from 0 to 255, count as paper. */
const PAPER = 244;

/** Nothing is cut off. */
export const NO_MARGINS = { top: 0, bottom: 0, left: 0, right: 0 };

/**
 * Finds the part of a page that stays.
 *
 * @param {Rect} whole The page.
 * @param {number} turns Quarter turns to the right that it asks for.
 * @param {Margins} margins What is cut off.
 * @returns {Rect | null} The part, or null when the page is too small for that.
 */
export function boxOf(whole, turns, { top, bottom, left, right }) {
  const { width, height, matrix } = upright({ box: whole, turns });
  if (width - left - right < SHORTEST || height - top - bottom < SHORTEST) return null;
  const [a, b, c, d, e, f] = matrix;
  const point = (/** @type {number} */ x, /** @type {number} */ y) => [
    a * x + c * y + e,
    b * x + d * y + f,
  ];
  const [x1 = 0, y1 = 0] = point(left, bottom);
  const [x2 = 0, y2 = 0] = point(width - right, height - top);
  return [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)];
}

/**
 * Finds what is cut off of a page.
 *
 * @param {Rect} whole The page.
 * @param {number} turns Quarter turns to the right that it asks for.
 * @param {Rect} shown What is shown of it.
 * @returns {Margins} The margins.
 */
export function marginsOf(whole, turns, shown) {
  const [left, bottom, right, top] = [
    shown[0] - whole[0],
    shown[1] - whole[1],
    whole[2] - shown[2],
    whole[3] - shown[3],
  ].map((side) => Math.max(0, side));
  // From the top around to the left, as the page is without turns.
  const sides = [top ?? 0, right ?? 0, bottom ?? 0, left ?? 0];
  const side = (/** @type {number} */ index) => sides[(index - turns + 8) % 4] ?? 0;
  return { top: side(0), right: side(1), bottom: side(2), left: side(3) };
}

/**
 * Tells if two boxes are the same.
 *
 * @param {Rect} a One.
 * @param {Rect} b The other.
 * @returns {boolean} True when no side differs.
 */
export function isSameBox(a, b) {
  return a.every((side, index) => Math.abs(side - (b[index] ?? 0)) < SAME);
}

/**
 * Finds the margins around everything that is on a page.
 *
 * @param {import('pdfjs-dist').PDFPageProxy} page The page, which must be shown as a whole.
 * @returns {Promise<Margins | null>} The margins, or null when the page is empty.
 */
export async function findContent(page) {
  const { width } = page.getViewport({ scale: 1 });
  const scale = LOOK / width;
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = LOOK;
  canvas.height = Math.max(1, Math.round(viewport.height));
  await page.render({ canvas, viewport, background: 'white' }).promise;
  const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data;
  if (!pixels) return null;
  const [across, down] = [canvas.width, canvas.height];
  let [left, top, right, bottom] = [across, down, -1, -1];
  for (let y = 0; y < down; y++) {
    for (let x = 0; x < across; x++) {
      const at = (y * across + x) * 4;
      const darkest = Math.min(pixels[at] ?? 255, pixels[at + 1] ?? 255, pixels[at + 2] ?? 255);
      if (darkest >= PAPER) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  canvas.width = 0;
  if (right < 0) return null;
  const margin = (/** @type {number} */ size) => Math.max(0, size / scale - AROUND);
  return {
    top: margin(top),
    bottom: margin(down - bottom - 1),
    left: margin(left),
    right: margin(across - right - 1),
  };
}
