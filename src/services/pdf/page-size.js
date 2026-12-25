/**
 * @file The size of a page as people know it, such as A4.
 */

/** Usual papers, upright, in millimetres. */
const PAPERS = /** @type {const} */ ([
  ['A3', 297, 420],
  ['A4', 210, 297],
  ['A5', 148, 210],
  ['Letter', 215.9, 279.4],
  ['Legal', 215.9, 355.6],
  ['Tabloid', 279.4, 431.8],
]);

/** Programs round the sizes of papers in their own way. */
const TOLERANCE = 1.5;

const MILLIMETRES = 25.4 / 72;

/**
 * @typedef {object} PageSize
 * @property {string | null} paper Name of the paper, when it is a usual one.
 * @property {boolean} isWide Whether it lies on its side.
 * @property {number} width In whole millimetres.
 * @property {number} height In whole millimetres.
 */

/**
 * Names a size.
 *
 * @param {number} width In points.
 * @param {number} height In points.
 * @returns {PageSize} The size.
 */
export function nameSize(width, height) {
  const [across, up] = [width * MILLIMETRES, height * MILLIMETRES];
  const [short, long] = [Math.min(across, up), Math.max(across, up)];
  const paper = PAPERS.find(
    ([, w, h]) => Math.abs(w - short) < TOLERANCE && Math.abs(h - long) < TOLERANCE,
  );
  return {
    paper: paper?.[0] ?? null,
    isWide: across > up,
    width: Math.round(across),
    height: Math.round(up),
  };
}

/**
 * Reads the size of a page as it is shown.
 *
 * @param {import('./engine.js').Pdf} pdf The document as it is shown.
 * @param {number} position The page, from 1.
 * @returns {Promise<PageSize>} The size.
 */
export async function readPageSize(pdf, position) {
  const { width, height } = (await pdf.getPage(position)).getViewport({ scale: 1 });
  return nameSize(width, height);
}
