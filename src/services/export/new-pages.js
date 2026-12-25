/**
 * @file Places pictures and words on the pages of a new document.
 */
import { breakLines, LINE_HEIGHT, PADDING } from '../marks/text.js';

/**
 * @typedef {import('../native/conversion.js').NewPage} NewPage
 * @typedef {import('../native/conversion.js').NewObject} NewObject
 * @typedef {'picture' | 'a4' | 'letter'} Paper `picture` is a page in the shape of its picture.
 * @typedef {'none' | 'narrow'} Margin The free space around a picture.
 */

/** Sizes of paper in points. */
export const PAPERS = {
  a4: { width: 595.276, height: 841.89 },
  letter: { width: 612, height: 792 },
};

/** Points for each pixel, as screens show pictures. */
const POINTS_PER_PIXEL = 0.75;
/** The longest side of a page in the shape of its picture, which is that of A4. */
const LONGEST_SIDE = 842;
/** Free space around words, so that 80 typed letters fit on A4, and around pictures with a margin: 1 cm. */
const TEXT_MARGIN = 54;
const PICTURE_MARGIN = 28.35;
/** Letters that a tabulator goes to. */
const TAB = 4;

/**
 * Places a picture on a page of its own. Wide pictures get wide pages.
 *
 * @param {{ width: number, height: number }} picture Its size in pixels.
 * @param {Paper} paper The paper.
 * @param {Margin} margin The free space.
 * @returns {{ page: NewPage, rect: [number, number, number, number] }} The page, and the space of the
 *   picture in its middle.
 */
export function placePicture({ width, height }, paper, margin) {
  const edge = margin === 'none' ? 0 : PICTURE_MARGIN;
  let page;
  if (paper === 'picture') {
    const scale = Math.min(POINTS_PER_PIXEL, LONGEST_SIDE / Math.max(width, height));
    // Nobody can see a page that is only a few points long.
    page = {
      width: Math.max(3, width * scale) + 2 * edge,
      height: Math.max(3, height * scale) + 2 * edge,
    };
  } else {
    const size = PAPERS[paper];
    page = width > height ? { width: size.height, height: size.width } : size;
  }
  const room = { width: page.width - 2 * edge, height: page.height - 2 * edge };
  const scale = Math.min(room.width / width, room.height / height);
  const left = (page.width - width * scale) / 2;
  const bottom = (page.height - height * scale) / 2;
  return { page, rect: [left, bottom, left + width * scale, bottom + height * scale] };
}

/**
 * Reads a file with nothing but words. It is UTF-8 or UTF-16 when it can be, and otherwise in the old
 * Western alphabet of Windows.
 *
 * @param {Uint8Array} bytes The file.
 * @returns {string} Its text, with `\n` at the end of lines, spaces for tabulators, and without signs
 *   that cannot be seen, except the one for a new page.
 */
export function readWords(bytes) {
  const [first, second] = bytes;
  let text;
  if (first === 0xff && second === 0xfe) text = new TextDecoder('utf-16le').decode(bytes);
  else if (first === 0xfe && second === 0xff) text = new TextDecoder('utf-16be').decode(bytes);
  else {
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      text = new TextDecoder('windows-1252').decode(bytes);
    }
  }
  return text
    .replaceAll(/\r\n?/g, '\n')
    .replaceAll(/(?![\n\t\f])\p{Cc}|[\u200b\ufeff]/gu, '')
    .replaceAll(/[^\n\t]*\t[^\n]*/g, (line) =>
      line
        .split('\t')
        .reduce(
          (before, after) => before.padEnd((Math.floor(before.length / TAB) + 1) * TAB) + after,
        ),
    );
}

/**
 * Places words on pages.
 *
 * @param {string} text The words, from {@link readWords}.
 * @param {object} look How they look.
 * @param {'a4' | 'letter'} look.paper The paper.
 * @param {NonNullable<NewObject['font']>} look.font The font.
 * @param {number} look.size Size of the letters.
 * @param {(words: string) => number} widthOf Measures words in this font and size.
 * @returns {{ page: NewPage, object: NewObject }[]} The pages, at least one.
 */
export function placeWords(text, { paper, font, size }, widthOf) {
  const page = PAPERS[paper];
  /** @type {NewObject['rect']} */
  const rect = [TEXT_MARGIN, TEXT_MARGIN, page.width - TEXT_MARGIN, page.height - TEXT_MARGIN];
  const width = rect[2] - rect[0] - 2 * PADDING;
  const most = Math.floor((rect[3] - rect[1] - 2 * PADDING) / (size * LINE_HEIGHT));
  return text
    .split('\f')
    .flatMap((part, index, parts) => {
      // Many programs end the last page like the others.
      if (index > 0 && index === parts.length - 1 && part.trim() === '') return [];
      const lines = breakLines(part.replace(/\n+$/, ''), width, widthOf);
      const pages = [];
      for (let from = 0; from < lines.length; from += most) {
        const object = {
          page: 0,
          kind: /** @type {const} */ ('textBox'),
          rect,
          font,
          fontSize: size,
        };
        pages.push({ page, object: { ...object, lines: lines.slice(from, from + most) } });
      }
      return pages;
    })
    .map(({ page, object }, index) => ({ page, object: { ...object, page: index + 1 } }));
}
