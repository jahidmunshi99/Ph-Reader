/**
 * @file Prints pages. They are drawn as pictures into a hidden part of the window, which is all that
 * the print dialog of the system gets to see. The rules for it are in `styles/print.css`.
 */
import { AnnotationMode, PermissionFlag } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { getPrintLayers } from './extras.js';
import { showUndrawnValues } from './forms.js';

/** @typedef {import('./engine.js').Pdf} Pdf */

/** Pixels for each point of 1/72 inch: 200 dots per inch. */
const SCALE = 200 / 72;

/** The longest side of a picture in pixels, for pages as large as a plan. */
const LONGEST_SIDE = 6000;

/** Whether the web view prints pages of different sizes. Only Chromium does and has this property. */
const HAS_PAPER_SIZES = 'userAgentData' in navigator;

/** Takes away what was printed last. */
let clear = () => {};

/**
 * Tells if the author of a document allows printing it.
 *
 * @param {Pdf} pdf The document.
 * @returns {Promise<boolean>} False only when it is forbidden.
 */
export async function mayPrint(pdf) {
  const allowed = await pdf.getPermissions();
  return !allowed || allowed.has(PermissionFlag.PRINT);
}

/**
 * Draws pages and opens the print dialog of the system, where the printer is chosen.
 *
 * @param {Pdf} pdf The document.
 * @param {number[]} numbers The pages, from 1.
 * @param {object} options
 * @param {AbortSignal} options.signal Stops the drawing.
 * @param {(count: number) => void} options.onDrawn Called with the number of pages drawn so far.
 * @returns {Promise<() => Promise<void>>} Opens the dialog. The pages stay until the window is used
 *   again, because macOS still reads them while its dialog is open.
 * @throws {Error} When a page cannot be drawn, or the signal stopped it.
 */
export async function preparePrint(pdf, numbers, { signal, onDrawn }) {
  clear();
  const place = document.createElement('div');
  place.id = 'print-pages';
  place.setAttribute('aria-hidden', 'true');
  const styles = new CSSStyleSheet();
  /** @type {string[]} */
  const pictures = [];
  const used = new AbortController();
  const remove = () => {
    used.abort();
    place.remove();
    for (const picture of pictures) URL.revokeObjectURL(picture);
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== styles);
    clear = () => {};
  };
  clear = remove;

  const layers = getPrintLayers(pdf);
  try {
    await showUndrawnValues(pdf);
    /** @type {Set<string>} */
    const sizes = new Set();
    for (const [index, number] of numbers.entries()) {
      const { url, width, height } = await drawPage(pdf, number, layers, signal);
      pictures.push(url);
      signal.throwIfAborted();
      // Every size of page gets a paper of its own, so that wide pages are printed wide. WebKit
      // cannot do that; see `styles/print.css`.
      const size = `size-${width}-${height}`;
      if (HAS_PAPER_SIZES && !sizes.has(size)) {
        sizes.add(size);
        styles.insertRule(`@page ${size} { size: ${width}pt ${height}pt; margin: 0; }`);
        styles.insertRule(`#print-pages .${size} { page: ${size}; height: ${height}pt; }`);
      }
      const image = new Image();
      image.src = url;
      image.alt = '';
      const sheet = document.createElement('div');
      sheet.className = size;
      sheet.append(image);
      place.append(sheet);
      await image.decode();
      signal.throwIfAborted();
      onDrawn(index + 1);
    }
  } catch (error) {
    remove();
    throw error;
  }

  return async () => {
    document.body.append(place);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, styles];
    // On macOS Tauri puts its own command here and answers with a promise.
    await /** @type {unknown} */ (window.print());
    for (const type of ['pointerdown', 'keydown']) {
      window.addEventListener(type, remove, { capture: true, signal: used.signal });
    }
  };
}

/**
 * Draws a page as it is meant for paper.
 *
 * @param {Pdf} pdf The document.
 * @param {number} number The page.
 * @param {ReturnType<typeof getPrintLayers>} layers The layers.
 * @param {AbortSignal} signal Stops the drawing.
 * @returns {Promise<{ url: string, width: number, height: number }>} The address of the picture,
 *   which must be revoked, and the size of the page in whole points.
 */
async function drawPage(pdf, number, layers, signal) {
  signal.throwIfAborted();
  const page = await pdf.getPage(number);
  const { width, height } = page.getViewport({ scale: 1 });
  // Where all paper is the same, a wide page is turned to fill it.
  const isTurned = !HAS_PAPER_SIZES && width > height;
  const viewport = page.getViewport({
    scale: Math.min(SCALE, LONGEST_SIDE / Math.max(width, height)),
    rotation: (page.rotate + (isTurned ? 90 : 0)) % 360,
  });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  const task = page.render({
    canvas,
    viewport,
    background: 'white',
    intent: 'print',
    annotationMode: AnnotationMode.ENABLE_STORAGE,
    optionalContentConfigPromise: layers,
  });
  const stop = () => task.cancel();
  signal.addEventListener('abort', stop);
  try {
    await task.promise;
  } finally {
    signal.removeEventListener('abort', stop);
  }
  /** @type {Blob | null} */
  const blob = await new Promise((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', 0.95);
  });
  canvas.width = 0;
  page.cleanup();
  if (!blob) throw new Error(`page ${number} has no picture`);
  return {
    url: URL.createObjectURL(blob),
    width: Math.max(1, Math.round(width)),
    height: Math.max(1, Math.round(height)),
  };
}
