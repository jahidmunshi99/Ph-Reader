/**
 * @file Small pictures of pages. They are drawn one after another, only when asked for, and the last
 * ones are kept.
 */
import { baseOf, pageAt } from './arranged.js';
import { getPdf } from './engine.js';

/** Width in pixels; twice what is usually shown, for sharp screens. */
const WIDTH = 112;

/** Pictures that are kept for each document, a few kilobytes each. */
const KEPT = 400;

/**
 * The pictures of each document as it was opened, by what they show.
 *
 * @type {WeakMap<import('./engine.js').Pdf, Map<string, string>>}
 */
const pictures = new WeakMap();

/**
 * Names what a picture shows. It stays the same when the page moves.
 *
 * @param {import('./engine.js').Pdf} pdf The document.
 * @param {number} number The page.
 * @param {number} width Width in pixels.
 * @returns {string} The name.
 */
function keyOf(pdf, number, width) {
  const { page, turns } = pageAt(pdf, number);
  return `${page} ${turns % 4} ${width}`;
}

/** The end of the queue. */
let last = Promise.resolve();

/**
 * Gives the picture of a page.
 *
 * @param {number} id The document.
 * @param {number} number The page, from 1.
 * @param {AbortSignal} signal Ends the wait when the picture is not needed any more.
 * @param {number} [width] Its width in pixels.
 * @returns {Promise<string | null>} An address for an image, or null when it was not drawn.
 */
export function getThumbnail(id, number, signal, width = WIDTH) {
  const pdf = getPdf(id);
  const find = () => pdf && pictures.get(baseOf(pdf))?.get(keyOf(pdf, number, width));
  const ready = find();
  if (!pdf || ready) return Promise.resolve(ready || null);
  const drawn = last.then(() => {
    const isNeeded = !signal.aborted && getPdf(id) === pdf;
    return isNeeded ? (find() ?? draw(pdf, number, width)) : null;
  });
  last = drawn.then(
    () => {},
    () => {},
  );
  // A page that cannot be drawn stays empty here; the page area shows it as well as it can.
  return drawn.catch(() => null);
}

/**
 * @param {import('./engine.js').Pdf} pdf The document.
 * @param {number} number The page.
 * @param {number} wanted Width in pixels.
 * @returns {Promise<string>} An address with the picture inside.
 */
async function draw(pdf, number, wanted) {
  const page = await pdf.getPage(number);
  const { width } = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: wanted / width });
  const canvas = document.createElement('canvas');
  canvas.width = wanted;
  // A page can be a very long strip; its end does not help in a small picture.
  canvas.height = Math.min(wanted * 3, Math.max(1, Math.round(viewport.height)));
  await page.render({ canvas, viewport, background: 'white' }).promise;
  const picture = canvas.toDataURL('image/jpeg', 0.8);
  canvas.width = 0;
  // Frees the images of the page. PDF.js waits when the page is being drawn elsewhere.
  page.cleanup();

  const base = baseOf(pdf);
  const kept = pictures.get(base) ?? new Map();
  pictures.set(base, kept);
  kept.set(keyOf(pdf, number, wanted), picture);
  if (kept.size > KEPT) kept.delete(kept.keys().next().value);
  return picture;
}
