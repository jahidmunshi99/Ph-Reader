/**
 * @file Makes a picture file of a page, as PDF.js draws it for paper.
 */
import { AnnotationMode } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { getPrintLayers } from '../pdf/extras.js';
import { showUndrawnValues } from '../pdf/forms.js';
import { withDensity } from './density.js';

/**
 * @typedef {import('../pdf/engine.js').Pdf} Pdf
 *
 * @typedef {object} Look How the pictures are made.
 * @property {'png' | 'jpeg'} format The kind of file.
 * @property {boolean} isGray Whether they have only shades of grey.
 * @property {number} dpi Pixels for each inch of the page.
 * @property {boolean} hasComments Whether comments and highlights are on them. Fields of forms always
 *   are.
 */

/** The longest side in pixels that every web view can draw. */
const LONGEST_SIDE = 16_000;
/** The most pixels. More need more than 400 MB while they are drawn. */
const MOST_PIXELS = 100_000_000;
/** How good a JPEG file is. */
const QUALITY = 0.9;

/**
 * Tells how large the picture of a page is.
 *
 * @param {{ width: number, height: number }} page The page in points, as it is shown.
 * @param {number} dpi The wanted pixels for each inch.
 * @returns {{ width: number, height: number, dpi: number }} Its size in pixels. A very large page gets
 *   fewer for each inch.
 */
export function sizeOf({ width, height }, dpi) {
  const scale = Math.min(
    dpi / 72,
    LONGEST_SIDE / Math.max(width, height),
    Math.sqrt(MOST_PIXELS / (width * height)),
  );
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    dpi: scale * 72,
  };
}

/**
 * Reads the size of a page.
 *
 * @param {Pdf} pdf The document.
 * @param {number} position The page.
 * @returns {Promise<{ width: number, height: number }>} In points, as it is shown.
 */
export async function pageSize(pdf, position) {
  const { width, height } = (await pdf.getPage(position)).getViewport({ scale: 1 });
  return { width, height };
}

/**
 * Lets PDF.js leave the comments of a page out. The document itself does not change.
 *
 * @param {Pdf} pdf The document.
 * @param {import('pdfjs-dist').PDFPageProxy} page The page.
 * @returns {Promise<Pdf['annotationStorage']['print']>} What says so.
 */
async function withoutComments(pdf, page) {
  const all = await page.getAnnotations({ intent: 'print' });
  const comments = all.filter(({ subtype }) => subtype !== 'Widget' && subtype !== 'Link');
  const storage = pdf.annotationStorage;
  const before = comments.map(({ id }) => [id, storage.getRawValue(id)]);
  // The copy is made before anything else can look at the document.
  for (const { id } of comments) storage.setValue(id, { noView: true, noPrint: true });
  const { print } = storage;
  for (const [id, value] of before) {
    storage.remove(id);
    if (value !== undefined) storage.setValue(id, value);
  }
  return print;
}

/**
 * Draws a page as it is meant for paper.
 *
 * @param {Pdf} pdf The document with its changes.
 * @param {number} position The page, from 1.
 * @param {number} dpi Pixels for each inch of the page. A very large page gets fewer.
 * @param {object} options
 * @param {boolean} options.hasComments Whether comments and highlights are on it.
 * @param {boolean} [options.isRead] Whether its pixels are read afterwards, which is then faster.
 * @param {AbortSignal} signal Stops it.
 * @returns {Promise<{ canvas: HTMLCanvasElement, context: CanvasRenderingContext2D, dpi: number }>} The
 *   picture and how many pixels it has for each inch. Set its width to 0 when it is not needed any more.
 * @throws {Error} When the page cannot be drawn, or the signal stopped it.
 */
export async function drawPage(pdf, position, dpi, { hasComments, isRead = false }, signal) {
  signal.throwIfAborted();
  const page = await pdf.getPage(position);
  const size = sizeOf(page.getViewport({ scale: 1 }), dpi);
  const viewport = page.getViewport({ scale: size.dpi / 72 });
  await showUndrawnValues(pdf);
  const storage = hasComments ? null : await withoutComments(pdf, page);
  const layers = getPrintLayers(pdf);
  signal.throwIfAborted();
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width: size.width, height: size.height });
  const context = canvas.getContext('2d', { alpha: false, willReadFrequently: isRead });
  if (!context) throw new Error('There is no space for the picture of the page');
  const task = page.render({
    canvas,
    viewport,
    background: 'white',
    intent: 'print',
    annotationMode: AnnotationMode.ENABLE_STORAGE,
    printAnnotationStorage: storage ?? undefined,
    optionalContentConfigPromise: layers,
  });
  const stop = () => task.cancel();
  signal.addEventListener('abort', stop);
  try {
    await task.promise;
    return { canvas, context, dpi: size.dpi };
  } catch (error) {
    canvas.width = 0;
    throw error;
  } finally {
    signal.removeEventListener('abort', stop);
  }
}

/**
 * Draws a page into a file.
 *
 * @param {Pdf} pdf The document with its changes.
 * @param {number} position The page, from 1.
 * @param {Look} look How.
 * @param {AbortSignal} signal Stops it.
 * @returns {Promise<Uint8Array<ArrayBuffer>>} The PNG or JPEG file.
 * @throws {Error} When the page cannot be drawn, or the signal stopped it.
 */
export async function drawPageFile(pdf, position, { format, isGray, dpi, hasComments }, signal) {
  const options = { hasComments, isRead: isGray };
  const drawn = await drawPage(pdf, position, dpi, options, signal);
  try {
    if (isGray) removeColors(drawn.context);
    /** @type {Blob | null} */
    const blob = await new Promise((resolve) => {
      drawn.canvas.toBlob(resolve, `image/${format}`, QUALITY);
    });
    signal.throwIfAborted();
    if (!blob) throw new Error(`page ${position} has no picture`);
    return withDensity(new Uint8Array(await blob.arrayBuffer()), drawn.dpi);
  } finally {
    // Frees its memory now and not some time later.
    drawn.canvas.width = 0;
  }
}

/** Rows that are read at once, so that a large page does not need its memory twice. */
const ROWS = 256;

/**
 * Changes every colour to the grey that is as bright.
 *
 * @param {CanvasRenderingContext2D} context The picture.
 */
export function removeColors(context) {
  const { width, height } = context.canvas;
  for (let top = 0; top < height; top += ROWS) {
    const part = context.getImageData(0, top, width, Math.min(ROWS, height - top));
    const { data } = part;
    for (let at = 0; at < data.length; at += 4) {
      const grey =
        ((data[at] ?? 0) * 77 + (data[at + 1] ?? 0) * 150 + (data[at + 2] ?? 0) * 29) >> 8;
      data[at] = grey;
      data[at + 1] = grey;
      data[at + 2] = grey;
    }
    context.putImageData(part, 0, top);
  }
}
