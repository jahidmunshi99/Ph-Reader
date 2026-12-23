/**
 * @file Pictures for the pages of a document: chooses a file and hands over what goes into the PDF.
 */
import * as v from 'valibot';
import { callNative } from './call.js';

/**
 * @typedef {object} PictureData A picture as the PDF will hold it.
 * @property {number} width In pixels.
 * @property {number} height In pixels.
 * @property {boolean} isJpeg Whether `data` is a JPEG file. Otherwise it is red, green and blue of
 *   each pixel, compressed with Deflate.
 * @property {boolean} isGray Whether there is only one value for each pixel.
 * @property {Uint8Array<ArrayBuffer>} data The picture.
 * @property {Uint8Array<ArrayBuffer>} alpha How much of each pixel is seen, compressed with Deflate;
 *   empty when all of them are full.
 */

/**
 * Asks for a picture and reads it.
 *
 * @returns {Promise<Uint8Array<ArrayBuffer> | null>} The file, or null when the person cancels.
 * @throws {import('./call.js').NativeError} `FILE_UNREADABLE` when it is too large or unreadable.
 */
export async function pickPicture() {
  const bytes = await callNative('pick_picture', {}, v.instance(ArrayBuffer));
  return bytes.byteLength > 0 ? new Uint8Array(bytes) : null;
}

/**
 * Keeps a picture with an open document, until that is closed.
 *
 * @param {number} document The document.
 * @param {string} id Name of the picture, which objects use.
 * @param {PictureData} picture The picture.
 * @returns {Promise<null>} Resolves when it is kept.
 * @throws {import('./call.js').NativeError} When there is no space for it.
 */
export function addPicture(document, id, { data, alpha, ...about }) {
  const body = new Uint8Array(data.length + alpha.length);
  body.set(data);
  body.set(alpha, data.length);
  const picture = JSON.stringify({ document, id, ...about, alpha: alpha.length });
  return callNative('add_picture', body, v.null(), { picture });
}
