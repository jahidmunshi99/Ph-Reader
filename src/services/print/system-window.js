/**
 * @file Prints with the print window of the system. The sides of paper are drawn as pictures into a
 * hidden part of the window, which is all that the print window gets to see. The rules for it are in
 * `styles/print.css`.
 */
import { drawSheet, layOutPages } from './sheet-picture.js';

/** The pictures are all in memory at once, so they have fewer pixels than for a printer of Windows. */
const DPI = 200;

/** Whether the web view prints pages of different sizes. Only Chromium does and has this property. */
const HAS_PAPER_SIZES = 'userAgentData' in navigator;

/** How much of the height is used in WebKit, which begins a new paper for the smallest rest. */
const USED_HEIGHT = 0.995;

/** Takes away what was printed last. */
let clear = () => {};

/**
 * Draws the sides and opens the print window of the system, where the printer is chosen.
 *
 * @param {import('../pdf/engine.js').Pdf} pdf The document with its changes.
 * @param {object} job
 * @param {readonly number[][]} job.sheets The pages of every side of paper.
 * @param {import('./layout.js').Arrangement} job.arrangement How they are put on paper.
 * @param {import('./sheet-picture.js').Content} job.content What is printed.
 * @param {number} job.dpi The most pixels for each inch.
 * @param {object} options
 * @param {AbortSignal} options.signal Stops the drawing.
 * @param {(count: number) => void} options.onDrawn Called with the number of sides drawn so far.
 * @returns {Promise<{ paper: { width: number, height: number }, open: () => Promise<void> }>} The size
 *   of the first side in points as it lies, and what opens the window. The pictures stay until the app
 *   is used again, because macOS still reads them while its window is open.
 * @throws {Error} When a page cannot be drawn, or the signal stopped it.
 */
export async function preparePrint(
  pdf,
  { sheets, arrangement, content, dpi },
  { signal, onDrawn },
) {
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

  let paper = { width: 0, height: 0 };
  try {
    /** @type {Set<string>} */
    const sizes = new Set();
    for (const [index, pages] of sheets.entries()) {
      const layout = await layOutPages(pdf, pages, arrangement);
      if (index === 0) paper = { width: layout.width, height: layout.height };
      const context = await drawSheet(pdf, pages, layout, content, Math.min(DPI, dpi), signal);
      // WebKit gives all pages the same paper, so what lies otherwise than the first one is turned.
      const isOther =
        !HAS_PAPER_SIZES && layout.width > layout.height !== paper.width > paper.height;
      const url = await pictureOf(isOther ? turned(context) : context.canvas);
      pictures.push(url);
      signal.throwIfAborted();
      const [width, height] = [Math.round(layout.width), Math.round(layout.height)];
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
      if (!HAS_PAPER_SIZES) {
        sheet.style.aspectRatio = `${paper.width} / ${paper.height * USED_HEIGHT}`;
      }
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

  const open = async () => {
    document.body.append(place);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, styles];
    // On macOS Tauri puts its own command here and answers with a promise.
    await /** @type {unknown} */ (window.print());
    for (const type of ['pointerdown', 'keydown']) {
      window.addEventListener(type, remove, { capture: true, signal: used.signal });
    }
  };
  return { paper, open };
}

/**
 * Turns a picture by a quarter.
 *
 * @param {CanvasRenderingContext2D} context The picture. It is empty afterwards.
 * @returns {HTMLCanvasElement} The turned one.
 */
function turned({ canvas }) {
  const copy = document.createElement('canvas');
  Object.assign(copy, { width: canvas.height, height: canvas.width });
  const context = copy.getContext('2d', { alpha: false });
  if (!context) throw new Error('There is no space for the picture of the sheet');
  context.translate(copy.width, 0);
  context.rotate(Math.PI / 2);
  context.drawImage(canvas, 0, 0);
  canvas.width = 0;
  return copy;
}

/**
 * Makes a file of a picture.
 *
 * @param {HTMLCanvasElement} canvas The picture. It is empty afterwards.
 * @returns {Promise<string>} Its address, which must be revoked.
 */
async function pictureOf(canvas) {
  /** @type {Blob | null} */
  const blob = await new Promise((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', 0.95);
  });
  canvas.width = 0;
  if (!blob) throw new Error('a sheet has no picture');
  return URL.createObjectURL(blob);
}
