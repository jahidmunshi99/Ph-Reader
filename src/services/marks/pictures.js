/**
 * @file Prepares pictures for a PDF. A photo keeps its bytes when a PDF can show them as they are;
 * everything else is drawn once and stored again.
 */

/** @typedef {import('../native/pictures.js').PictureData} PictureData */

/** The most pixels of a picture that is stored again. Larger ones are made smaller. */
const MOST_PIXELS = 40_000_000;
/** Quality of photos that must be stored again. */
const QUALITY = 0.95;

/** Addresses of the pictures that are shown, by their names. @type {Map<string, string>} */
const shown = new Map();

/**
 * Remembers how a picture looks.
 *
 * @param {string} id Its name.
 * @param {Blob} picture The picture.
 */
export function showPicture(id, picture) {
  shown.set(id, URL.createObjectURL(picture));
}

/**
 * Gives the address of a picture.
 *
 * @param {string | null} id Its name.
 * @returns {string | undefined} The address, or undefined when it is not known.
 */
export function pictureUrl(id) {
  return id === null ? undefined : shown.get(id);
}

/**
 * Forgets pictures of a document that was closed.
 *
 * @param {Iterable<string>} ids Their names.
 */
export function forgetPictures(ids) {
  for (const id of ids) {
    URL.revokeObjectURL(shown.get(id) ?? '');
    shown.delete(id);
  }
}

/** The first bytes of the files that can be read, as text with one letter for each byte. */
const BEGINNINGS = /** @type {const} */ ([
  { type: 'image/png', pattern: /^\x89PNG/ },
  { type: 'image/jpeg', pattern: /^\xff\xd8\xff/ },
  { type: 'image/gif', pattern: /^GIF8/ },
  { type: 'image/webp', pattern: /^RIFF....WEBP/s },
  { type: 'image/bmp', pattern: /^BM/ },
]);

/**
 * Finds out what a file is from its first bytes; its name can be wrong.
 *
 * @param {Uint8Array} bytes The file.
 * @returns {string | null} The type, or null when it is not a picture that can be read.
 */
export function typeOf(bytes) {
  const start = String.fromCharCode(...bytes.subarray(0, 16));
  return BEGINNINGS.find(({ pattern }) => pattern.test(start))?.type ?? null;
}

/**
 * Makes what goes into the PDF.
 *
 * @param {Uint8Array<ArrayBuffer>} bytes The file.
 * @returns {Promise<{ picture: PictureData, look: Blob } | null>} The picture and how it looks, or
 *   null when the file is not a picture that can be read.
 */
export async function readPicture(bytes) {
  const type = typeOf(bytes);
  if (!type) return null;
  const file = new Blob([bytes], { type });
  const jpeg = type === 'image/jpeg' ? readJpeg(bytes) : null;
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) return null;
  try {
    const none = new Uint8Array();
    if (jpeg) return { picture: { ...jpeg, isJpeg: true, data: bytes, alpha: none }, look: file };

    const factor = Math.min(1, Math.sqrt(MOST_PIXELS / (image.width * image.height)));
    const width = Math.max(1, Math.floor(image.width * factor));
    const height = Math.max(1, Math.floor(image.height * factor));
    const canvas = document.createElement('canvas');
    Object.assign(canvas, { width, height });
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(image, 0, 0, width, height);
    const about = { width, height, isGray: false };
    if (type === 'image/jpeg') {
      const look = await toBlob(canvas, type);
      const data = new Uint8Array(await look.arrayBuffer());
      return { picture: { ...about, isJpeg: true, data, alpha: none }, look };
    }
    const { colors, alpha } = split(context.getImageData(0, 0, width, height).data);
    const data = await compress(colors);
    const picture = { ...about, isJpeg: false, data, alpha: alpha ? await compress(alpha) : none };
    // An animation would move here, but not in the PDF.
    return { picture, look: type === 'image/gif' ? await toBlob(canvas, 'image/png') : file };
  } finally {
    image.close();
  }
}

/**
 * Makes a file for showing a picture from what goes into the PDF.
 *
 * @param {PictureData} picture The picture.
 * @returns {Promise<Blob>} The file.
 * @throws {Error} When the data does not fit the size.
 */
export async function drawPicture({ width, height, isJpeg, data, alpha }) {
  if (isJpeg) return new Blob([data], { type: 'image/jpeg' });
  const colors = await decompress(data);
  const seen = alpha.length > 0 ? await decompress(alpha) : null;
  const pixels = new Uint8ClampedArray(width * height * 4);
  if (colors.length * 4 !== pixels.length * 3 || (seen && seen.length * 4 !== pixels.length)) {
    throw new Error('The picture is not complete');
  }
  for (let index = 0; index * 4 < pixels.length; index++) {
    pixels[index * 4] = colors[index * 3] ?? 0;
    pixels[index * 4 + 1] = colors[index * 3 + 1] ?? 0;
    pixels[index * 4 + 2] = colors[index * 3 + 2] ?? 0;
    pixels[index * 4 + 3] = seen?.[index] ?? 255;
  }
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  canvas.getContext('2d')?.putImageData(new ImageData(pixels, width, height), 0, 0);
  return toBlob(canvas, 'image/png');
}

/**
 * Stores what is on a canvas as a file.
 *
 * @param {HTMLCanvasElement} canvas The canvas.
 * @param {string} type The type of the file.
 * @returns {Promise<Blob>} The file.
 * @throws {Error} When there is not enough memory.
 */
function toBlob(canvas, type) {
  return new Promise((resolve, reject) => {
    const done = (/** @type {Blob | null} */ blob) =>
      blob ? resolve(blob) : reject(new Error('The picture cannot be stored'));
    canvas.toBlob(done, type, QUALITY);
  });
}

/**
 * Separates the colours of pixels from how much of them is seen.
 *
 * @param {Uint8ClampedArray} pixels Red, green, blue and alpha in turn.
 * @returns {{ colors: Uint8Array<ArrayBuffer>, alpha: Uint8Array<ArrayBuffer> | null }} Both; alpha
 *   is null when every pixel is full.
 */
export function split(pixels) {
  const count = pixels.length / 4;
  const colors = new Uint8Array(count * 3);
  const alpha = new Uint8Array(count);
  let isFull = true;
  for (let index = 0; index < count; index++) {
    colors[index * 3] = pixels[index * 4] ?? 0;
    colors[index * 3 + 1] = pixels[index * 4 + 1] ?? 0;
    colors[index * 3 + 2] = pixels[index * 4 + 2] ?? 0;
    const seen = pixels[index * 4 + 3] ?? 255;
    alpha[index] = seen;
    isFull &&= seen === 255;
  }
  return { colors, alpha: isFull ? null : alpha };
}

/**
 * Compresses bytes with Deflate, in the form that PDF calls Flate.
 *
 * @param {Uint8Array<ArrayBuffer>} bytes The bytes.
 * @returns {Promise<Uint8Array<ArrayBuffer>>} Fewer bytes.
 */
async function compress(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * Undoes {@link compress}.
 *
 * @param {Uint8Array<ArrayBuffer>} bytes The compressed bytes.
 * @returns {Promise<Uint8Array<ArrayBuffer>>} The bytes as they were.
 */
async function decompress(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * Reads the size of a photo that can go into a PDF as it is.
 *
 * @param {Uint8Array<ArrayBuffer>} bytes The JPEG file.
 * @returns {{ width: number, height: number, isGray: boolean } | null} The size, or null when PDF
 *   programs would show it in another way: turned, in other colours, or not at all.
 */
export function readJpeg(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = 2;
  while (at + 4 <= bytes.length && bytes[at] === 0xff) {
    const marker = bytes[at + 1] ?? 0;
    // Any number of these can stand before a marker.
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    const length = view.getUint16(at + 2);
    const start = at + 4;
    const end = at + 2 + length;
    if (length < 2 || end > bytes.length) return null;
    const part = bytes.subarray(start, end);
    if (marker === 0xe1 && !isUpright(part)) return null;
    if (marker === 0xe2 && !isUsualColor(part)) return null;
    // The usual, the extended and the progressive way; others are rare and not in PDF.
    if (marker >= 0xc0 && marker <= 0xc2) {
      const [bits, , , , , parts] = part;
      if (part.length < 6 || bits !== 8 || (parts !== 1 && parts !== 3)) return null;
      const [height, width] = [view.getUint16(start + 1), view.getUint16(start + 3)];
      return width > 0 && height > 0 ? { width, height, isGray: parts === 1 } : null;
    }
    if (marker === 0xda) return null;
    at = end;
  }
  return null;
}

/**
 * Tells if a camera held its picture upright.
 *
 * @param {Uint8Array} part A part of the file that can be from a camera.
 * @returns {boolean} False when it must be turned, or when that is not clear.
 */
function isUpright(part) {
  if (String.fromCharCode(...part.subarray(0, 6)) !== 'Exif\0\0') return true;
  const view = new DataView(part.buffer, part.byteOffset + 6, part.byteLength - 6);
  try {
    const isLittle = view.getUint16(0) === 0x4949;
    const list = view.getUint32(4, isLittle);
    const count = view.getUint16(list, isLittle);
    for (let index = 0; index < count; index++) {
      const entry = list + 2 + index * 12;
      const orientation = 0x0112;
      if (view.getUint16(entry, isLittle) === orientation) {
        return view.getUint16(entry + 8, isLittle) === 1;
      }
    }
    return true;
  } catch {
    // It points outside the file. Browsers decide what to do, and the result is stored again.
    return false;
  }
}

/**
 * Tells if a description of colours is of sRGB, which is what screens and PDF programs assume.
 *
 * @param {Uint8Array} part A part of the file that can describe colours.
 * @returns {boolean} False for others, such as those of phones with stronger colours.
 */
function isUsualColor(part) {
  const text = new TextDecoder('latin1').decode(part).replaceAll('\0', '');
  return !text.startsWith('ICC_PROFILE') || text.includes('sRGB');
}
