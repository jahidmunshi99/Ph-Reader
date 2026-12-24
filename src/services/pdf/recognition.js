/**
 * @file What recognizing text needs from PDF.js: which pages are scans, pictures of pages, and where
 * a page has text already.
 */
import { AnnotationMode, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { recognizePage } from '../native/recognition.js';
import { getPdf } from './engine.js';
import { readText } from './search.js';
import { chooseBetter, placeLines } from './recognized-lines.js';

/**
 * @typedef {import('./engine.js').Pdf} Pdf
 * @typedef {import('../native/recognition.js').Language} Language
 * @typedef {import('../native/recognition.js').Line} Line
 * @typedef {import('../native/recognition.js').PagePicture} PagePicture
 * @typedef {'fast' | 'balanced' | 'best'} Quality
 */

/** The longest side of a picture in pixels, for pages as large as a plan. */
const LONGEST_SIDE = 6000;
/** More characters are the text of the page and not only a stamp or a page number on a scan. */
const FEW = 200;
/** Milliseconds of work before the window may draw again. */
const SLICE = 40;

/** How often a page is read, and how. @type {Record<Quality, { dpi: number, data: 'fast' | 'best' }[]>} */
const WAYS = {
  fast: [{ dpi: 200, data: 'fast' }],
  balanced: [{ dpi: 300, data: 'fast' }],
  // Small print is clearer with more pixels and large print with less, so the surer result counts.
  best: [
    { dpi: 300, data: 'best' },
    { dpi: 400, data: 'best' },
  ],
};

const PICTURES = new Set([
  OPS.paintImageXObject,
  OPS.paintInlineImageXObject,
  OPS.paintImageMaskXObject,
  OPS.paintImageXObjectRepeat,
]);

/**
 * Finds the pages that are scans: those without text, and those with a picture and only a few words.
 *
 * @param {number} id The document.
 * @param {AbortSignal} signal Ends the search.
 * @returns {Promise<number[]>} The pages by their position.
 */
export async function findScans(id, signal) {
  const pdf = getPdf(id);
  const scans = [];
  let last = performance.now();
  for (let position = 1; pdf && position <= pdf.numPages; position++) {
    const { length } = (await readText(pdf, position)).text.trim();
    if (length === 0 || (length < FEW && (await hasPicture(pdf, position)))) scans.push(position);
    if (performance.now() - last > SLICE) {
      await new Promise((resolve) => setTimeout(resolve));
      last = performance.now();
    }
    signal.throwIfAborted();
  }
  return scans;
}

/**
 * Tells if a page shows a picture.
 *
 * @param {Pdf} pdf The document.
 * @param {number} position The page.
 * @returns {Promise<boolean>} False also when the page cannot be read.
 */
async function hasPicture(pdf, position) {
  try {
    const page = await pdf.getPage(position);
    const { fnArray } = await page.getOperatorList({ annotationMode: AnnotationMode.DISABLE });
    return fnArray.some((/** @type {number} */ operator) => PICTURES.has(operator));
  } catch {
    return false;
  }
}

/**
 * Recognizes the text of a page.
 *
 * @param {Pdf} pdf The document with its changes.
 * @param {number} position The page, from 1.
 * @param {object} options
 * @param {readonly Language[]} options.languages Its languages.
 * @param {Quality} options.quality How exact, and so how slow.
 * @param {boolean} options.isOnlyNew Leaves out words where the page has text already.
 * @param {AbortSignal} options.signal Stops it.
 * @returns {Promise<Line[]>} The lines, in the units of the page.
 * @throws {Error} When the page cannot be drawn or read, or the signal stopped it.
 */
export async function recognizeOnPage(pdf, position, { languages, quality, isOnlyNew, signal }) {
  const page = await pdf.getPage(position);
  /** @type {Line[][]} */
  const results = [];
  for (const { dpi, data } of WAYS[quality]) {
    const { picture, viewport } = await drawGray(page, dpi, signal);
    const lines = await recognizePage(picture, languages, data);
    signal.throwIfAborted();
    const toPage = (/** @type {number} */ x, /** @type {number} */ y) =>
      /** @type {[number, number]} */ (viewport.convertToPdfPoint(x, y).map(Number));
    results.push(placeLines(lines, toPage));
  }
  const best = results.reduce(chooseBetter);
  if (!isOnlyNew) return best;
  const known = await placesOfText(page);
  return best.flatMap((line) => {
    const words = line.words.filter(({ from, to }) => {
      const middle = pointOn(line, (from + to) / 2);
      return !known.some((rect) => isInside(rect, middle));
    });
    return words.length > 0 ? [{ ...line, words }] : [];
  });
}

/**
 * Finds the middle of the height of a line at one place.
 *
 * @param {Line} line The line, in the units of the page.
 * @param {number} part The place, from 0 to 1.
 * @returns {[number, number]} The point.
 */
function pointOn({ start, end, height }, part) {
  const [x, y] = [end[0] - start[0], end[1] - start[1]];
  const length = Math.hypot(x, y) || 1;
  const up = height / 2 / length;
  return [start[0] + x * part - y * up, start[1] + y * part + x * up];
}

const isInside = (
  /** @type {[number, number, number, number]} */ [left, bottom, right, top],
  /** @type {[number, number]} */ [x, y],
) => x >= left && x <= right && y >= bottom && y <= top;

/**
 * Finds where a page has text already.
 *
 * @param {import('pdfjs-dist').PDFPageProxy} page The page.
 * @returns {Promise<[number, number, number, number][]>} The space around each piece.
 */
async function placesOfText(page) {
  const { items } = await page.getTextContent({ disableNormalization: true });
  return items.flatMap((item) => {
    if (!('str' in item) || item.str.trim() === '') return [];
    const [a = 1, b = 0, c = 0, d = 1, e = 0, f = 0] = item.transform;
    const [along, across] = [Math.hypot(a, b) || 1, Math.hypot(c, d) || 1];
    const [right, up] = [item.width / along, item.height / across];
    const xs = [e, e + a * right, e + c * up, e + a * right + c * up];
    const ys = [f, f + b * right, f + d * up, f + b * right + d * up];
    return [[Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]];
  });
}

/**
 * Draws a page in shades of grey, turned as it is shown. Comments are not on it, because they have
 * their own text.
 *
 * @param {import('pdfjs-dist').PDFPageProxy} page The page.
 * @param {number} dpi Pixels for each inch; fewer on very large pages.
 * @param {AbortSignal} signal Stops the drawing.
 * @returns {Promise<{ picture: PagePicture, viewport: ReturnType<typeof page.getViewport> }>} The
 *   picture, and what finds places of it on the page.
 */
async function drawGray(page, dpi, signal) {
  signal.throwIfAborted();
  const size = page.getViewport({ scale: 1 });
  const scale = Math.min(dpi / 72, LONGEST_SIDE / Math.max(size.width, size.height));
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
  if (!context) throw new Error('There is no space for the picture of the page');
  const task = page.render({
    canvas,
    viewport,
    background: 'white',
    intent: 'print',
    annotationMode: AnnotationMode.DISABLE,
  });
  const stop = () => task.cancel();
  signal.addEventListener('abort', stop);
  try {
    await task.promise;
  } finally {
    signal.removeEventListener('abort', stop);
  }
  const { width, height } = canvas;
  const { data } = context.getImageData(0, 0, width, height);
  const pixels = new Uint8Array(width * height);
  for (let index = 0, at = 0; index < pixels.length; index++, at += 4) {
    // How bright the eye sees red, green and blue.
    pixels[index] =
      ((data[at] ?? 0) * 77 + (data[at + 1] ?? 0) * 150 + (data[at + 2] ?? 0) * 29) >> 8;
  }
  canvas.width = 0;
  return { picture: { width, height, dpi: Math.round(scale * 72), pixels }, viewport };
}
