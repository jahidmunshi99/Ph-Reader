/**
 * @file Words on pages: which signs can be written and where lines end. The helper program writes the
 * lines as they are made here, so that they look the same in the file.
 */

/** Distance between lines for each unit of the size, as in `src-tauri/src/helper/appearance.rs`. */
export const LINE_HEIGHT = 1.2;
/** Where words stand in their line, from its top. */
export const BASELINE = 0.95;
/** Free space around the words of a text box. */
export const PADDING = 3;

/** Fonts with the same widths as those that every PDF program has. */
const PAGE_FONTS = {
  sans: 'Helvetica, Arial, "Liberation Sans", sans-serif',
  serif: 'Times, "Times New Roman", "Liberation Serif", serif',
  mono: 'Courier, "Courier New", "Liberation Mono", monospace',
};

/** Signs of the Western alphabet of Windows outside Latin-1, as in `western` in `appearance.rs`. */
const EXTRA = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';

/** @typedef {Partial<Pick<import('../native/marks.js').Mark, 'font' | 'isBold' | 'isItalic'>>} Letters */

/**
 * Gives the letters of words on a page as a style.
 *
 * @param {Letters} letters The font, and whether it is bold or leans.
 * @returns {{ fontFamily: string, fontWeight: 'bold' | 'normal', fontStyle: 'italic' | 'normal' }}
 *   The style.
 */
export function letterStyle({ font = 'sans', isBold, isItalic }) {
  return {
    fontFamily: PAGE_FONTS[font],
    fontWeight: isBold ? 'bold' : 'normal',
    fontStyle: isItalic ? 'italic' : 'normal',
  };
}

/**
 * Finds a sign that cannot be written on a page.
 *
 * @param {string} text The words.
 * @returns {string | null} The first such sign, or null.
 */
export function foreignSign(text) {
  const isWestern = (/** @type {string} */ sign) =>
    /[\n -~\u00a0-\u00ff]/.test(sign) || EXTRA.includes(sign);
  return [...text].find((sign) => !isWestern(sign)) ?? null;
}

/** @type {CanvasRenderingContext2D | null} */
let context = null;

/**
 * Measures words as they will be on the page.
 *
 * @param {string} words The words.
 * @param {number} size Size of the letters.
 * @param {Letters} [letters] The letters.
 * @returns {number} The width.
 */
export function measure(words, size, letters = {}) {
  context ??= document.createElement('canvas').getContext('2d');
  if (!context) return 0;
  // Large, because browsers round the widths of small letters.
  const { fontFamily, fontWeight, fontStyle } = letterStyle(letters);
  context.font = `${fontStyle} ${fontWeight} 100px ${fontFamily}`;
  return (context.measureText(words).width / 100) * size;
}

/**
 * Breaks words into lines.
 *
 * @param {string} text The words, with line ends of the person.
 * @param {number} width The most that fits in a line.
 * @param {(words: string) => number} widthOf Measures words.
 * @returns {string[]} The lines, at least one.
 */
export function breakLines(text, width, widthOf) {
  const fits = (/** @type {string} */ words) => widthOf(words) <= width;
  return text.split('\n').flatMap((paragraph) => {
    /** @type {string[]} */
    const lines = [];
    let line = '';
    for (const word of paragraph.split(/(?<= )/)) {
      if (fits((line + word).trimEnd())) {
        line += word;
        continue;
      }
      if (line) lines.push(line.trimEnd());
      line = '';
      // A word that is longer than a line is broken where it must be.
      for (const letter of word) {
        if (line && !fits((line + letter).trimEnd())) {
          lines.push(line);
          line = '';
        }
        line += letter;
      }
    }
    return [...lines, line.trimEnd()];
  });
}
