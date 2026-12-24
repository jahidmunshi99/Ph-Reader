/**
 * @file Takes the picture of a watermark out of a file, so that it can be used again when the
 * watermark is changed in a later session.
 */
import { OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';

/** How long to wait for a picture that PDF.js prepares, in milliseconds. */
const PATIENCE = 10_000;

/**
 * Finds the picture in a layer.
 *
 * @param {import('./engine.js').Pdf} pdf The document as it was opened.
 * @param {string} layer The layer of the watermark.
 * @param {readonly number[]} pages Pages that can have it.
 * @returns {Promise<Uint8Array<ArrayBuffer> | null>} The picture as a PNG file, or null when it is not
 *   there.
 */
export async function takePicture(pdf, layer, pages) {
  for (const number of pages) {
    if (number > pdf.numPages) continue;
    const page = await pdf.getPage(number);
    const { fnArray, argsArray } = await page.getOperatorList();
    /** Whether each part that has begun is in the layer. @type {boolean[]} */
    const parts = [];
    for (const [index, operation] of fnArray.entries()) {
      const given = argsArray[index];
      if (operation === OPS.beginMarkedContentProps) parts.push(given?.[1]?.id === layer);
      else if (operation === OPS.beginMarkedContent) parts.push(false);
      else if (operation === OPS.endMarkedContent) parts.pop();
      else if (operation === OPS.paintImageXObject && parts.includes(true)) {
        const image = await getImage(page, String(given?.[0]));
        return image ? toFile(image) : null;
      }
    }
  }
  return null;
}

/**
 * Waits for a picture that is on a page.
 *
 * @param {import('pdfjs-dist').PDFPageProxy} page The page, whose list of operations was read.
 * @param {string} name The name of the picture in that list.
 * @returns {Promise<Parameters<typeof toFile>[0] | null>} The picture, or null when it does not come.
 */
export function getImage(page, name) {
  const objects = name.startsWith('g_') ? page.commonObjs : page.objs;
  return Promise.race([
    new Promise((resolve) => objects.get(name, resolve)),
    new Promise((resolve) => setTimeout(resolve, PATIENCE, null)),
  ]);
}

/**
 * Writes a picture of PDF.js as a file.
 *
 * @param {{ width: number, height: number, bitmap?: ImageBitmap | null, data?: Uint8Array }} image
 *   The picture.
 * @returns {Promise<Uint8Array<ArrayBuffer> | null>} The PNG file, or null when it is not a picture
 *   that can be read.
 */
export async function toFile({ width, height, bitmap, data }) {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  const context = canvas.getContext('2d');
  if (!context) return null;
  if (bitmap) {
    context.drawImage(bitmap, 0, 0);
  } else {
    const channels = (data?.length ?? 0) / (width * height);
    const pixels = context.createImageData(width, height);
    // Scans in black and white have eight pixels in each byte.
    const row = Math.ceil(width / 8);
    const isBlackAndWhite = data?.length === row * height;
    if (!data || (channels !== 3 && channels !== 4 && !isBlackAndWhite)) return null;
    if (isBlackAndWhite) {
      for (let pixel = 0; pixel < width * height; pixel++) {
        const x = pixel % width;
        const byte = data[Math.floor(pixel / width) * row + (x >> 3)] ?? 0;
        pixels.data.fill(byte & (0x80 >> (x & 7)) ? 255 : 0, pixel * 4, pixel * 4 + 3);
        pixels.data[pixel * 4 + 3] = 255;
      }
      context.putImageData(pixels, 0, 0);
      return store(canvas);
    }
    for (let pixel = 0; pixel < width * height; pixel++) {
      for (let channel = 0; channel < 4; channel++) {
        pixels.data[pixel * 4 + channel] =
          channel < channels ? (data[pixel * channels + channel] ?? 0) : 255;
      }
    }
    context.putImageData(pixels, 0, 0);
  }
  return store(canvas);
}

/**
 * Writes what is on a canvas as a file.
 *
 * @param {HTMLCanvasElement} canvas The canvas, which is empty afterwards.
 * @returns {Promise<Uint8Array<ArrayBuffer> | null>} The PNG file, or null without enough memory.
 */
async function store(canvas) {
  /** @type {Blob | null} */
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  canvas.width = 0;
  return blob && new Uint8Array(await blob.arrayBuffer());
}
