/**
 * @file Words that a page has already: which letters belong together, and how others are written in
 * their font.
 */
import { rectAround, turnBack } from './geometry.js';

/**
 * @typedef {import('../native/marks.js').Mark} Mark
 * @typedef {Mark['rect']} Rect
 *
 * @typedef {object} Run Words beside each other that look the same.
 * @property {string} text The words.
 * @property {string} font The name that PDF.js gives their font.
 * @property {number} size The size of the letters.
 * @property {number} width How far they reach.
 * @property {[number, number]} start Where the first letter stands.
 * @property {Rect} area A narrow band through all of the letters.
 * @property {Rect} space The space that the letters take.
 *
 * @typedef {object} Letters The letters of a font of the file that are known.
 * @property {string} family The name of the font for the browser.
 * @property {Map<string, { code: number, sign: string, width: number }>} known For each letter its
 *   number in the file, the sign that shows it in the font, and its width in thousandths of the size.
 * @property {number} gap Free space that follows a space, in the same units.
 */

/** Words with more space between them, for each unit of the size, are not one line of text. */
const LARGEST_GAP = 1;
/** Less space than this is not between words. */
const SMALLEST_GAP = 0.15;
/** Bottom and top of letters, for each unit of the size, without and with those that hang down. */
const REACH = { bottom: -0.04, deep: -0.26, top: 0.82 };

/** Scripts whose letters change their form or order when they stand together. */
const JOINED = /[\u0590-\u08ff\u0900-\u0fff\u1000-\u109f\u1780-\u18af]/;

/**
 * Tells if words are in a script whose letters cannot be put after each other one by one.
 *
 * @param {string} text The words.
 * @returns {boolean} True for scripts such as Bengali or Arabic.
 */
export function isJoined(text) {
  return JOINED.test(text);
}

/**
 * Finds the words that stand upright on a page.
 *
 * @param {readonly { str: string, transform: number[], width: number, fontName: string }[]} items The
 *   pieces that PDF.js finds, in the units of the page.
 * @param {number} turns Quarter turns of the page to the right when it is shown.
 * @returns {Run[]} The words in the order of the file.
 */
export function findRuns(items, turns) {
  const along = turnBack([1, 0], turns);
  const up = turnBack([0, 1], turns);
  /** @type {{ text: string, font: string, size: number, from: number, to: number, height: number }[]} */
  const runs = [];
  let isAfterSpace = false;
  for (const { str, transform, width, fontName } of items) {
    if (str.trim() === '') {
      isAfterSpace = true;
      continue;
    }
    const [a = 0, b = 0, c = 0, d = 0, x = 0, y = 0] = transform;
    const size = Math.hypot(c, d);
    const length = Math.hypot(a, b);
    const isUpright = length > 0 && (a * along[0] + b * along[1]) / length > 0.999;
    const isMirrored = c * up[0] + d * up[1] <= 0;
    if (!isUpright || isMirrored || size < 1 || width <= 0) {
      isAfterSpace = false;
      continue;
    }
    const from = x * along[0] + y * along[1];
    const height = x * up[0] + y * up[1];
    const last = runs.at(-1);
    const gap = last ? (from - last.to) / size : Infinity;
    if (
      last &&
      last.font === fontName &&
      Math.abs(last.size - size) < size * 0.02 &&
      Math.abs(last.height - height) < size * 0.05 &&
      gap > -0.3 &&
      gap < LARGEST_GAP
    ) {
      const isApart = (isAfterSpace || gap > SMALLEST_GAP) && !/\s$/.test(last.text + str[0]);
      last.text += (isApart && !last.text.endsWith(' ') ? ' ' : '') + str;
      last.to = from + width;
    } else {
      runs.push({ text: str, font: fontName, size, from, to: from + width, height });
    }
    isAfterSpace = false;
  }
  const at = (/** @type {number} */ way, /** @type {number} */ high) =>
    /** @type {[number, number]} */ ([
      way * along[0] + high * up[0],
      way * along[1] + high * up[1],
    ]);
  return runs.map(({ text, font, size, from, to, height }) => {
    const band = (/** @type {number} */ bottom, /** @type {number} */ top) =>
      rectAround([...at(from, height + bottom * size), ...at(to, height + top * size)]);
    const bottom = /[^\sA-Za-fh-ik-or-xz0-9.:'"*+-]/.test(text) ? REACH.deep : REACH.bottom;
    return {
      text: text.trimEnd(),
      font,
      size,
      width: to - from,
      start: at(from, height),
      area: band(0.1, 0.4),
      space: band(bottom, REACH.top),
    };
  });
}

/**
 * Writes words with the letters of a font.
 *
 * @param {Letters} letters The letters.
 * @param {string} text The words.
 * @returns {{ lines: number[][], width: number } | string} The numbers of the letters for each line, as
 *   `OwnWords` in `src-tauri/src/helper/marks.rs` has them, with the width of the longest line for each
 *   unit of the size. A sign that is not among the letters comes back alone.
 */
export function ownWords({ known, gap }, text) {
  let longest = 0;
  /** @type {number[][]} */
  const lines = [];
  for (const line of text.split('\n')) {
    /** @type {number[]} */
    const numbers = [];
    let width = 0;
    for (let at = 0; at < line.length;) {
      // Some letters are drawn together, such as those of “ffi”.
      const size = [3, 2, 1].find((size) => known.has(line.slice(at, at + size)));
      const letter = known.get(line.slice(at, at + (size ?? 1)));
      if (letter) {
        numbers.push(letter.code);
        width += letter.width;
      }
      if (line[at] === ' ' && (size ?? 1) === 1) {
        if (gap > 0) numbers.push(-gap);
        width += gap;
      } else if (!letter) {
        return String.fromCodePoint(line.codePointAt(at) ?? 0);
      }
      at += size ?? 1;
    }
    lines.push(numbers);
    longest = Math.max(longest, width / 1000);
  }
  return { lines, width: longest };
}

/**
 * Finds out how wide the spaces between words are. Many files have no sign for a space, and wider ones
 * make lines equally long.
 *
 * @param {Letters['known']} known The letters.
 * @param {Pick<Run, 'text' | 'size' | 'width'>} run Words of the page.
 * @returns {number} The space after the sign for a space, when there is one, in thousandths.
 */
export function gapOf(known, { text, size, width }) {
  const hasSpace = known.has(' ');
  const count = text.split(' ').length - 1;
  const all = ownWords({ family: '', known, gap: 0 }, text);
  if (count === 0 || typeof all === 'string') return hasSpace ? 0 : 250;
  const rest = Math.round((width / size - all.width) * 1000) / count;
  return Math.round(Math.min(1000, Math.max(hasSpace ? 0 : 150, rest)));
}
