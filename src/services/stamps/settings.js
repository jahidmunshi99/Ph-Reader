/**
 * @file The settings of headers and footers, page numbers and watermarks: how they begin, and how they
 * are kept in the file. The native side only stores them as text, see `src-tauri/src/helper/stamps.rs`.
 */
import * as v from 'valibot';

const color = v.pipe(v.string(), v.regex(/^#[\da-f]{6}$/));
const positive = (/** @type {number} */ most) =>
  v.pipe(v.number(), v.minValue(0), v.maxValue(most));
const words = v.pipe(v.string(), v.maxLength(500));

/** What every kind has. `pages` has lasting numbers, or is null for all pages. */
const common = {
  color,
  pages: v.nullable(v.array(v.pipe(v.number(), v.integer(), v.minValue(1)))),
  skipsFirst: v.boolean(),
};
const letters = {
  font: v.picklist(['sans', 'serif', 'mono']),
  size: v.pipe(v.number(), v.minValue(1), v.maxValue(400)),
  /** Free space at the left and right edge, and at the upper and lower one, in points. */
  marginX: positive(2000),
  marginY: positive(2000),
};

/** Ways to write a page number. */
export const NUMBER_FORMATS = /** @type {const} */ ([
  'plain',
  'ofTotal',
  'word',
  'wordOfTotal',
  'roman',
]);

const headerSchema = v.object({
  kind: v.literal('header'),
  ...common,
  ...letters,
  /** The words at the top left, middle and right, then those at the bottom. */
  slots: v.pipe(v.array(words), v.length(6)),
  /** What stands for the date and the file name; both stay as they were when this was added. */
  date: words,
  file: words,
});
const numbersSchema = v.object({
  kind: v.literal('numbers'),
  ...common,
  ...letters,
  format: v.picklist(NUMBER_FORMATS),
  /** The number of the first page. */
  start: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(99_999)),
  /** As in `slots`, from 0. */
  place: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(5)),
});
const watermarkSchema = v.object({
  kind: v.literal('watermark'),
  ...common,
  source: v.picklist(['text', 'picture']),
  text: words,
  /** The name of the picture in this session. It is null for one that only the file has. */
  image: v.nullable(v.string()),
  /** Width of the picture for each unit of its height. */
  ratio: v.pipe(v.number(), v.minValue(0.001), v.maxValue(1000)),
  opacity: v.pipe(v.number(), v.minValue(0), v.maxValue(1)),
  /** Degrees to the left. */
  angle: v.pipe(v.number(), v.minValue(-360), v.maxValue(360)),
  /** Where its middle is, from the lower left corner that the person sees, as parts of the page. */
  x: v.pipe(v.number(), v.minValue(0), v.maxValue(1)),
  y: v.pipe(v.number(), v.minValue(0), v.maxValue(1)),
  /** Its width as a part of the width of the page. */
  width: v.pipe(v.number(), v.minValue(0.01), v.maxValue(5)),
  isBehind: v.boolean(),
});

/** Settings of any kind, for changes that were kept on this computer. */
export const stampSchema = v.variant('kind', [headerSchema, numbersSchema, watermarkSchema]);

const SCHEMAS = { header: headerSchema, numbers: numbersSchema, watermark: watermarkSchema };

/**
 * @typedef {v.InferOutput<typeof headerSchema>} Header
 * @typedef {v.InferOutput<typeof numbersSchema>} Numbers
 * @typedef {v.InferOutput<typeof watermarkSchema>} Watermark
 * @typedef {Header | Numbers | Watermark} Stamp
 * @typedef {Stamp['kind']} StampKind
 * @typedef {{ header?: Header, numbers?: Numbers, watermark?: Watermark }} Stamps
 */

/** Every kind, in the order of the menu. @type {readonly StampKind[]} */
export const STAMP_KINDS = ['header', 'numbers', 'watermark'];

/** The usual distance from the edge: 10 mm at the top and bottom, 15 mm at the sides. */
const MARGINS = { marginX: 42.5, marginY: 28.3 };

/**
 * Gives the settings that a kind begins with.
 *
 * @param {StampKind} kind The kind.
 * @param {{ date: string, file: string }} about The date and the file name for a header.
 * @returns {Stamp} The settings.
 */
export function firstStamp(kind, { date, file }) {
  const every = { pages: null, skipsFirst: false };
  const small = { font: /** @type {const} */ ('sans'), size: 9, color: '#111418', ...MARGINS };
  switch (kind) {
    case 'header':
      return { kind, ...every, ...small, slots: ['', '', '', '', '', ''], date, file };
    case 'numbers':
      return { kind, ...every, ...small, format: 'ofTotal', start: 1, place: 4 };
    default:
      return {
        kind: 'watermark',
        ...every,
        source: 'text',
        text: 'DRAFT',
        color: '#d92d20',
        image: null,
        ratio: 1,
        opacity: 0.25,
        angle: 45,
        x: 0.5,
        y: 0.5,
        width: 0.8,
        isBehind: true,
      };
  }
}

/**
 * Reads settings from a file. Other programs can have changed them, so nothing in them is trusted.
 *
 * @param {StampKind} kind The kind.
 * @param {string} text The settings as text.
 * @returns {Stamp | null} The settings, or null when they make no sense.
 */
export function readStamp(kind, text) {
  try {
    const { success, output } = v.safeParse(SCHEMAS[kind], JSON.parse(text));
    if (!success) return null;
    // The names of pictures are those of another session.
    return output.kind === 'watermark' ? { ...output, image: null } : output;
  } catch {
    return null;
  }
}

/**
 * Writes settings for the file. Pages are named by where they are in the new file.
 *
 * @param {Stamp} stamp The settings.
 * @param {ReadonlyMap<number, number>} positions The position of each lasting number.
 * @returns {string} The settings as text.
 */
export function writeStamp(stamp, positions) {
  const pages = stamp.pages && stamp.pages.flatMap((page) => positions.get(page) ?? []);
  return JSON.stringify({ ...stamp, pages });
}
