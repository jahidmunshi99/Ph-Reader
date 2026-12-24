/**
 * @file Writes into a picture how large it is on paper. Pictures from a canvas do not say it, so other
 * programs would print a page of 300 dpi three times as large as it is.
 */

/** Bytes before the first part of a PNG file. */
const PNG_START = 8;
/** Bytes of the first part of a PNG file, which says its size. */
const PNG_HEADER = 25;
const INCHES_PER_METRE = 39.3701;

/**
 * Adds the density to a file from a canvas.
 *
 * @param {Uint8Array<ArrayBuffer>} file A PNG or JPEG file.
 * @param {number} dpi Pixels for each inch.
 * @returns {Uint8Array<ArrayBuffer>} The file with it, or the same file when it is built in another
 *   way than expected.
 */
export function withDensity(file, dpi) {
  if (file[0] === 0x89) return withPngDensity(file, dpi);
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const isJfif = file.length > 18 && view.getUint32(0) === 0xffd8ffe0 && file[6] === 0x4a;
  if (!isJfif) return file;
  const copy = file.slice();
  const about = new DataView(copy.buffer);
  about.setUint8(13, 1); // Pixels for each inch.
  about.setUint16(14, Math.round(dpi));
  about.setUint16(16, Math.round(dpi));
  return copy;
}

/**
 * Adds the part `pHYs` to a PNG file.
 *
 * @param {Uint8Array<ArrayBuffer>} file The file.
 * @param {number} dpi Pixels for each inch.
 * @returns {Uint8Array<ArrayBuffer>} The file with it.
 */
function withPngDensity(file, dpi) {
  const at = PNG_START + PNG_HEADER;
  if (file.length <= at) return file;
  const part = new Uint8Array(21);
  const view = new DataView(part.buffer);
  const perMetre = Math.round(dpi * INCHES_PER_METRE);
  view.setUint32(0, 9);
  part.set(new TextEncoder().encode('pHYs'), 4);
  view.setUint32(8, perMetre);
  view.setUint32(12, perMetre);
  view.setUint8(16, 1); // The unit is the metre.
  view.setUint32(17, checksum(part.subarray(4, 17)));
  const copy = new Uint8Array(file.length + part.length);
  copy.set(file.subarray(0, at));
  copy.set(part, at);
  copy.set(file.subarray(at), at + part.length);
  return copy;
}

/**
 * Works out the checksum of a part of a PNG file, a CRC-32.
 *
 * @param {Uint8Array} bytes The part.
 * @returns {number} The checksum.
 */
export function checksum(bytes) {
  let sum = 0xffffffff;
  for (const byte of bytes) {
    sum ^= byte;
    for (let bit = 0; bit < 8; bit++) sum = sum & 1 ? (sum >>> 1) ^ 0xedb88320 : sum >>> 1;
  }
  return (sum ^ 0xffffffff) >>> 0;
}
