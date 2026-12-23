/**
 * @file Small pictures of pages. They are drawn one after another, only when asked for, and the last
 * ones are kept.
 */
import { getPdf } from './engine.js';

/** Width in pixels; twice what is shown, for sharp screens. */
const WIDTH = 112;

/** Pictures that are kept for each document, a few kilobytes each. */
const KEPT = 400;

/** @type {WeakMap<import('./engine.js').Pdf, Map<number, string>>} */
const pictures = new WeakMap();

/** The end of the queue. */
let last = Promise.resolve();

/**
 * Gives the picture of a page.
 *
 * @param {number} id The document.
 * @param {number} number The page, from 1.
 * @param {AbortSignal} signal Ends the wait when the picture is not needed any more.
 * @returns {Promise<string | null>} An address for an image, or null when it was not drawn.
 */
export function getThumbnail(id, number, signal) {
  const pdf = getPdf(id);
  const ready = pdf && pictures.get(pdf)?.get(number);
  if (!pdf || ready) return Promise.resolve(ready || null);
  const drawn = last.then(() => {
    const isNeeded = !signal.aborted && getPdf(id) === pdf;
    return isNeeded ? (pictures.get(pdf)?.get(number) ?? draw(pdf, number)) : null;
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
 * @returns {Promise<string>} An address with the picture inside.
 */
async function draw(pdf, number) {
  const page = await pdf.getPage(number);
  const { width } = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: WIDTH / width });
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  // A page can be a very long strip; its end does not help in a small picture.
  canvas.height = Math.min(WIDTH * 3, Math.max(1, Math.round(viewport.height)));
  await page.render({ canvas, viewport, background: 'white' }).promise;
  const picture = canvas.toDataURL('image/jpeg', 0.8);
  canvas.width = 0;
  // Frees the images of the page. PDF.js waits when the page is being drawn elsewhere.
  page.cleanup();

  const kept = pictures.get(pdf) ?? new Map();
  pictures.set(pdf, kept);
  kept.set(number, picture);
  if (kept.size > KEPT) kept.delete(kept.keys().next().value);
  return picture;
}
