/**
 * @file Makes the picture of a visual signature from typed words or drawn lines, and remembers the
 * last one on this computer when the person wants that. It is only a picture: it proves nothing.
 */
import * as v from 'valibot';

/** Pixels for each unit, so that it is sharp when it is printed. */
const SHARP = 4;
/** Size of typed letters in units. */
const LETTERS = 48;
/** Width of a drawn line in units. */
const PEN = 2.5;
/** Free space around it in units. */
const EDGE = 6;
/** Where the browser keeps it, inside the folder of the app. */
const KEY = 'visual-signature';
/** Longer data is not remembered. */
const LONGEST = 3_000_000;

/** The fonts of typed signatures. */
export const FAMILIES = /** @type {const} */ ({
  script: "'Dancing Script', cursive",
  plain: "'Segoe UI', system-ui, sans-serif",
});

const colorSchema = v.picklist(['#111418', '#1f3a93']);
const signatureSchema = v.variant('type', [
  v.object({
    type: v.literal('typed'),
    text: v.pipe(v.string(), v.maxLength(200)),
    style: v.picklist(['script', 'plain']),
    color: colorSchema,
  }),
  v.object({
    type: v.literal('drawn'),
    lines: v.array(v.array(v.tuple([v.number(), v.number()]))),
    color: colorSchema,
  }),
  v.object({ type: v.literal('image'), data: v.string() }),
]);

/**
 * @typedef {v.InferOutput<typeof signatureSchema>} VisualSignature Typed words, drawn lines, or a
 *   picture as Base64.
 */

/**
 * Writes bytes as text.
 *
 * @param {Uint8Array} bytes The bytes.
 * @returns {string} The text in Base64.
 */
export function toBase64(bytes) {
  let text = '';
  // More arguments than this at once can be too many.
  for (let at = 0; at < bytes.length; at += 8192) {
    text += String.fromCharCode(...bytes.subarray(at, at + 8192));
  }
  return btoa(text);
}

/**
 * Reads bytes that were written as text.
 *
 * @param {string} text The text in Base64.
 * @returns {Uint8Array<ArrayBuffer>} The bytes.
 */
function fromBase64(text) {
  return Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));
}

/**
 * Writes the shape of a drawn line, with soft corners.
 *
 * @param {readonly [number, number][]} line Its points.
 * @returns {string} A path of SVG.
 */
export function pathOf(line) {
  const [first, ...rest] = line;
  if (!first) return '';
  // A dot is a line too.
  if (rest.length === 0) return `M${first.join(' ')}h.01`;
  const last = rest.at(-1) ?? first;
  const curves = rest.slice(0, -1).map(([x, y], index) => {
    const [nextX, nextY] = rest[index + 1] ?? last;
    return `Q${x} ${y} ${(x + nextX) / 2} ${(y + nextY) / 2}`;
  });
  return `M${first.join(' ')}${curves.join('')}L${last.join(' ')}`;
}

/**
 * Makes the picture.
 *
 * @param {VisualSignature} signature What it shows.
 * @returns {Promise<Uint8Array<ArrayBuffer>>} The file of the picture.
 * @throws {Error} When it cannot be drawn.
 */
export async function drawSignature(signature) {
  if (signature.type === 'image') return fromBase64(signature.data);
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('no canvas');
  const begin = (/** @type {number[]} */ [left = 0, top = 0, right = 0, bottom = 0]) => {
    canvas.width = Math.ceil((right - left + 2 * EDGE) * SHARP);
    canvas.height = Math.ceil((bottom - top + 2 * EDGE) * SHARP);
    context.setTransform(SHARP, 0, 0, SHARP, (EDGE - left) * SHARP, (EDGE - top) * SHARP);
  };
  if (signature.type === 'typed') {
    const font = `${LETTERS}px ${FAMILIES[signature.style]}`;
    await document.fonts.load(font, signature.text);
    context.font = font;
    const size = context.measureText(signature.text);
    begin([
      -size.actualBoundingBoxLeft,
      -size.actualBoundingBoxAscent,
      size.actualBoundingBoxRight,
      size.actualBoundingBoxDescent,
    ]);
    // A new size of the canvas makes it forget everything.
    context.font = font;
    context.fillStyle = signature.color;
    context.fillText(signature.text, 0, 0);
  } else {
    const points = signature.lines.flat();
    const xs = points.map(([x]) => x);
    const ys = points.map(([, y]) => y);
    const least = (/** @type {number[]} */ all) => all.reduce((a, b) => Math.min(a, b), Infinity);
    const most = (/** @type {number[]} */ all) => all.reduce((a, b) => Math.max(a, b), -Infinity);
    begin([least(xs), least(ys), most(xs), most(ys)]);
    Object.assign(context, { lineWidth: PEN, lineCap: 'round', lineJoin: 'round' });
    context.strokeStyle = signature.color;
    for (const line of signature.lines) context.stroke(new Path2D(pathOf(line)));
  }
  /** @type {Blob | null} */
  const blob = await new Promise((resolve) => {
    canvas.toBlob(resolve, 'image/png');
  });
  if (!blob) throw new Error('The signature cannot be stored');
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Gives the signature that was remembered.
 *
 * @returns {VisualSignature | null} The signature, or null when there is none that can be read.
 */
export function rememberedSignature() {
  try {
    const found = v.safeParse(signatureSchema, JSON.parse(localStorage.getItem(KEY) ?? 'null'));
    return found.success ? found.output : null;
  } catch {
    // It is only a help, and it is asked for again.
    return null;
  }
}

/**
 * Remembers a signature on this computer, or forgets the one that is there.
 *
 * @param {VisualSignature | null} signature The signature, or null to forget.
 */
export function rememberSignature(signature) {
  try {
    const text = signature && JSON.stringify(signature);
    // An old one must not stay when the new one is too large.
    localStorage.removeItem(KEY);
    if (text && text.length <= LONGEST) localStorage.setItem(KEY, text);
  } catch {
    // There may be no space. Then the person makes it again next time.
  }
}
