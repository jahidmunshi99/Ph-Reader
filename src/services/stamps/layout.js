/**
 * @file Works out where headers, footers, page numbers and watermarks stand on each page. The preview
 * and the file use the same result, so that they cannot differ.
 *
 * Places are counted from the lower left corner of the page as the person sees it, in points.
 */
import { foreignSign, measure } from '../marks/text.js';

/**
 * @typedef {import('./settings.js').Stamp} Stamp
 * @typedef {import('../native/marks.js').Mark} Mark
 * @typedef {[number, number, number, number, number, number]} Matrix As in PDF.
 *
 * @typedef {object} Space A page.
 * @property {number} page Its lasting number.
 * @property {number} position Where it is now, from 1.
 * @property {Mark['rect']} box What is shown of it, in its own units.
 * @property {number} turns Quarter turns to the right that it asks for.
 *
 * @typedef {object} Part A line of words or a picture on one page, in step with `StampPart` in
 *   `src-tauri/src/helper/stamps.rs`, where every field is explained.
 * @property {number} page
 * @property {string} text
 * @property {string | null} image
 * @property {Mark['font']} font
 * @property {boolean} isBold
 * @property {string} color
 * @property {number} opacity
 * @property {Matrix} matrix
 * @property {boolean} isBehind
 */

/** Height of capital letters for each unit of their size. */
const CAPITALS = 0.72;

/** What the person can write for the page number, the number of pages, the date and the file name. */
export const TOKENS = /** @type {const} */ (['page', 'pages', 'date', 'file']);

/**
 * Joins two matrices.
 *
 * @param {Matrix} outer What is done last.
 * @param {Matrix} inner What is done first.
 * @returns {Matrix} Both together.
 */
export function join([a, b, c, d, e, f], [g, h, i, j, k, l]) {
  return [
    a * g + c * h,
    b * g + d * h,
    a * i + c * j,
    b * i + d * j,
    a * k + c * l + e,
    b * k + d * l + f,
  ];
}

/**
 * Gives the size of a page as the person sees it, and the matrix from there to its own units.
 *
 * @param {Pick<Space, 'box' | 'turns'>} space The page.
 * @returns {{ width: number, height: number, matrix: Matrix }} The size and the matrix.
 */
export function upright({ box: [left, bottom, right, top], turns }) {
  const [width, height] = [right - left, top - bottom];
  const matrices = /** @type {Matrix[]} */ ([
    [1, 0, 0, 1, left, bottom],
    [0, 1, -1, 0, right, bottom],
    [-1, 0, 0, -1, right, top],
    [0, -1, 1, 0, left, top],
  ]);
  const matrix = matrices[turns % 4] ?? [1, 0, 0, 1, left, bottom];
  return turns % 2 === 0 ? { width, height, matrix } : { width: height, height: width, matrix };
}

/**
 * Finds where a point of a page is as the person sees it.
 *
 * @param {Pick<Space, 'box' | 'turns'>} space The page.
 * @param {[number, number]} point The point in the units of the page.
 * @returns {[number, number]} From the lower left corner that the person sees.
 */
export function fromPage(space, [x, y]) {
  // The other way round for a turn is the same matrix with its sides exchanged.
  const [a, b, c, d, e, f] = upright(space).matrix;
  return [a * (x - e) + b * (y - f), c * (x - e) + d * (y - f)];
}

/**
 * Writes a number in small Roman letters.
 *
 * @param {number} number The number.
 * @returns {string} The letters, or the number itself when it has none.
 */
export function roman(number) {
  if (number < 1 || number > 3999) return String(number);
  const signs = /** @type {const} */ ([
    [1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'],
    [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i'],
  ]); // prettier-ignore
  let left = number;
  let words = '';
  for (const [value, sign] of signs) {
    while (left >= value) {
      words += sign;
      left -= value;
    }
  }
  return words;
}

/**
 * Writes a page number.
 *
 * @param {Pick<import('./settings.js').Numbers, 'format' | 'start'>} numbers How.
 * @param {number} position The place of the page, from 1.
 * @param {number} count All pages.
 * @returns {string} The words. They become a part of the document, so they are not translated.
 */
export function numberOf({ format, start }, position, count) {
  const number = start + position - 1;
  const last = start + count - 1;
  switch (format) {
    case 'ofTotal':
      return `${number} of ${last}`;
    case 'word':
      return `Page ${number}`;
    case 'wordOfTotal':
      return `Page ${number} of ${last}`;
    case 'roman':
      return roman(number);
    default:
      return String(number);
  }
}

/**
 * Tells if a page gets a stamp.
 *
 * @param {Stamp} stamp The stamp.
 * @param {Pick<Space, 'page' | 'position'>} space The page.
 * @returns {boolean} True when it does.
 */
function isOn({ pages, skipsFirst }, { page, position }) {
  return (!pages || pages.includes(page)) && !(skipsFirst && position === 1);
}

/**
 * Finds a sign of a stamp that cannot be written.
 *
 * @param {Stamp} stamp The stamp.
 * @returns {string | null} The first such sign, or null.
 */
export function foreignIn(stamp) {
  if (stamp.kind === 'numbers') return null;
  if (stamp.kind === 'watermark') return stamp.source === 'text' ? foreignSign(stamp.text) : null;
  return foreignSign(stamp.slots.map((slot) => fill(slot, stamp, 1, 1)).join(''));
}

/**
 * Tells if a stamp has nothing to show.
 *
 * @param {Stamp} stamp The stamp.
 * @returns {boolean} True when it is empty.
 */
export function isEmpty(stamp) {
  if (stamp.kind === 'header') return stamp.slots.every((slot) => slot.trim() === '');
  if (stamp.kind === 'numbers') return false;
  return stamp.source === 'text' ? stamp.text.trim() === '' : stamp.image === null;
}

/**
 * Puts the words for a page into a line of a header.
 *
 * @param {string} words The line, with names in braces.
 * @param {{ date: string, file: string }} about The date and the file name.
 * @param {number} position The place of the page.
 * @param {number} count All pages.
 * @returns {string} The words.
 */
export function fill(words, { date, file }, position, count) {
  const values = { page: String(position), pages: String(count), date, file };
  return words.replace(
    /\{(page|pages|date|file)\}/g,
    (_, name) => values[/** @type {keyof typeof values} */ (name)],
  );
}

/**
 * Finds where a line of words begins at one of the six places at the edge.
 *
 * @param {Pick<import('./settings.js').Header, 'size' | 'marginX' | 'marginY'>} look Its look.
 * @param {number} place The place: top left, middle, right, then the bottom.
 * @param {number} length How long the line is.
 * @param {{ width: number, height: number }} page The size of the page.
 * @returns {[number, number]} The point.
 */
function edge({ size, marginX, marginY }, place, length, { width, height }) {
  const x = [marginX, (width - length) / 2, width - marginX - length][place % 3] ?? marginX;
  return [x, place < 3 ? height - marginY - CAPITALS * size : marginY];
}

/**
 * Works out what a stamp puts on a page.
 *
 * @param {Stamp} stamp The stamp.
 * @param {Space} space The page.
 * @param {number} count All pages.
 * @returns {Part[]} The lines and pictures.
 */
export function partsOn(stamp, space, count) {
  if (!isOn(stamp, space)) return [];
  const { matrix, ...size } = upright(space);
  if (stamp.kind === 'watermark') return isEmpty(stamp) ? [] : [watermark(stamp, space)];
  const lines =
    stamp.kind === 'numbers'
      ? [{ place: stamp.place, words: numberOf(stamp, space.position, count) }]
      : stamp.slots.map((slot, place) => ({
          place,
          words: fill(slot, stamp, space.position, count).trim(),
        }));
  return lines
    .filter(({ words }) => words !== '')
    .map(({ place, words }) => {
      const { font, color, size: letters } = stamp;
      const [x, y] = edge(stamp, place, measure(words, letters, { font }), size);
      return {
        page: space.page,
        text: words,
        image: null,
        font,
        isBold: false,
        color,
        opacity: 1,
        matrix: join(matrix, [letters, 0, 0, letters, x, y]),
        isBehind: false,
      };
    });
}

/**
 * Gives the frame of a watermark on a page: its middle, its size, and how it is turned.
 *
 * @param {import('./settings.js').Watermark} stamp The watermark.
 * @param {Pick<Space, 'box' | 'turns'>} space The page.
 * @returns {{ x: number, y: number, width: number, height: number, angle: number }} The frame.
 */
export function frameOf(stamp, space) {
  const page = upright(space);
  const width = stamp.width * page.width;
  // Letters are as wide as the frame, and capitals as high.
  const unit = measure(stamp.text, 1, { isBold: true }) || 1;
  const height = stamp.source === 'text' ? (width / unit) * CAPITALS : width / stamp.ratio;
  return { x: stamp.x * page.width, y: stamp.y * page.height, width, height, angle: stamp.angle };
}

/**
 * Works out what a watermark puts on a page.
 *
 * @param {import('./settings.js').Watermark} stamp The watermark.
 * @param {Space} space The page.
 * @returns {Part} The line or picture.
 */
function watermark(stamp, space) {
  const { x, y, width, height, angle } = frameOf(stamp, space);
  const turn = (angle * Math.PI) / 180;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const isText = stamp.source === 'text';
  /** @type {Matrix} */
  const inner = isText
    ? [height / CAPITALS, 0, 0, height / CAPITALS, -width / 2, -height / 2]
    : [width, 0, 0, height, -width / 2, -height / 2];
  const { matrix } = upright(space);
  return {
    page: space.page,
    text: isText ? stamp.text : '',
    image: isText ? null : stamp.image,
    font: 'sans',
    isBold: true,
    color: stamp.color,
    opacity: stamp.opacity,
    matrix: join(join(matrix, [cos, sin, -sin, cos, x, y]), inner),
    isBehind: stamp.isBehind,
  };
}
