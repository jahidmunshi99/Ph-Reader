/**
 * @file Takes the pictures out of a page, as they are in the file: not turned, cut or made smaller.
 */
import { AnnotationMode, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { getImage, toFile } from '../pdf/stamp-picture.js';

/** Pictures with a shorter side are lines, dots and parts of a pattern. In pixels. */
const SMALL = 32;

/**
 * Finds the pictures of a page.
 *
 * @param {import('../pdf/engine.js').Pdf} pdf The document with its changes.
 * @param {number} position The page, from 1.
 * @param {object} options
 * @param {boolean} options.hasSmall Whether very small ones are taken too.
 * @param {Set<string>} options.known What was found on earlier pages; new ones are added to it.
 * @param {AbortSignal} options.signal Stops it.
 * @returns {AsyncGenerator<Uint8Array<ArrayBuffer>, void, void>} Each picture as a PNG file, once
 *   for the whole document.
 * @throws {Error} When the page cannot be read, or the signal stopped it.
 */
export async function* findImages(pdf, position, { hasSmall, known, signal }) {
  const page = await pdf.getPage(position);
  const { fnArray, argsArray } = await page.getOperatorList({
    annotationMode: AnnotationMode.DISABLE,
  });
  const names = new Set();
  for (const [index, operation] of fnArray.entries()) {
    signal.throwIfAborted();
    const given = argsArray[index]?.[0];
    /** @type {Parameters<typeof toFile>[0] | null} */
    let image = null;
    if (operation === OPS.paintImageXObject || operation === OPS.paintImageXObjectRepeat) {
      if (names.has(given)) continue;
      names.add(given);
      image = await getImage(page, String(given));
    } else if (operation === OPS.paintInlineImageXObject) {
      image = given;
    }
    if (!image || (!hasSmall && Math.min(image.width, image.height) < SMALL)) continue;
    const file = await toFile(image);
    if (!file) continue;
    const mark = await digest(file);
    if (known.has(mark)) continue;
    known.add(mark);
    yield file;
  }
}

/**
 * Makes a short mark of a file, which is the same only for the same content.
 *
 * @param {Uint8Array<ArrayBuffer>} file The file.
 * @returns {Promise<string>} The mark.
 */
async function digest(file) {
  return String(new Uint8Array(await crypto.subtle.digest('SHA-256', file)));
}
