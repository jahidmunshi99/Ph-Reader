/**
 * @file Reads the words of a page with their letters and colours, so that others can stand in their
 * place and look the same.
 */
import { AnnotationMode, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { findRuns, gapOf } from '../marks/old-words.js';

/**
 * @typedef {import('pdfjs-dist').PDFPageProxy} Page
 * @typedef {import('../marks/old-words.js').Run} Run
 * @typedef {import('../marks/old-words.js').Letters} Letters
 *
 * @typedef {object} Look How words look.
 * @property {Letters | null} letters The letters of their font, or null when the file does not have it
 *   or it cannot be written with.
 * @property {'sans' | 'serif' | 'mono'} font The usual font that is most like theirs.
 * @property {boolean} isBold Whether they are bold.
 * @property {boolean} isItalic Whether they lean.
 * @property {string} color Their colour.
 * @property {string} paper The colour behind them.
 *
 * @typedef {object} Font What PDF.js says about a font.
 * @property {string} [name] Its name in the file.
 * @property {boolean} [bold]
 * @property {boolean} [black]
 * @property {boolean} [italic]
 * @property {boolean} [isMonospace]
 * @property {boolean} [isSerifFont]
 * @property {boolean} [isType3Font] Whether its letters are little pages.
 * @property {boolean} [missingFile] Whether the file does not have it.
 * @property {boolean} [vertical] Whether it is written from top to bottom.
 * @property {boolean} [disableFontFace] Whether the browser cannot use it.
 *
 * @typedef {object} Glyph A letter in the operations of PDF.js.
 * @property {number} [originalCharCode] Its number in the file.
 * @property {string} fontChar The sign that shows it.
 * @property {string} unicode What it means.
 * @property {number} width In thousandths of the size.
 * @property {object | null} accent A second sign that is drawn over it.
 * @property {boolean} isInFont Whether the font has it.
 */

/** Pixels for each point in the picture that colours are taken from, and the most of them. */
const SHARP = 4;
const WIDEST = 2400;

/**
 * Finds the words of a page.
 *
 * @param {Page} page The page.
 * @param {number} turns Quarter turns to the right with which they stand upright.
 * @returns {Promise<Run[]>} The words.
 */
export async function readRuns(page, turns) {
  const { items } = await page.getTextContent();
  return findRuns(
    items.filter((item) => 'str' in item),
    turns,
  );
}

/**
 * Finds out how words look.
 *
 * @param {Page} page The page.
 * @param {Run} run The words.
 * @returns {Promise<Look>} Their look.
 */
export async function readLook(page, run) {
  const [known, colors] = await Promise.all([readLetters(page, run.font), readColors(page, run)]);
  // It is there, because the letters have been prepared.
  const font = /** @type {Font} */ (
    page.commonObjs.has(run.font) ? page.commonObjs.get(run.font) : {}
  );
  const name = font.name ?? '';
  const isMono = font.isMonospace || /courier|mono|consol/i.test(name);
  const isSerif =
    (font.isSerifFont && !/sans|arial|helvet|calibri/i.test(name)) ||
    /times|roman|georgia|garamond|cambria|minion|(?<!sans[- ]?)serif/i.test(name);
  const isUsable =
    known.size > 0 &&
    !font.missingFile &&
    !font.isType3Font &&
    !font.vertical &&
    !font.disableFontFace;
  return {
    letters: isUsable ? { family: run.font, known, gap: gapOf(known, run) } : null,
    font: isMono ? 'mono' : isSerif ? 'serif' : 'sans',
    isBold: Boolean(font.bold || font.black) || /bold|black|heavy/i.test(name),
    isItalic: Boolean(font.italic) || /italic|oblique/i.test(name),
    ...colors,
  };
}

/**
 * Collects the letters of a font that a page has.
 *
 * @param {Page} page The page.
 * @param {string} wanted The font.
 * @returns {Promise<Letters['known']>} The letters.
 */
async function readLetters(page, wanted) {
  const { fnArray, argsArray } = await page.getOperatorList();
  /** @type {Letters['known']} */
  const known = new Map();
  let font = '';
  /** @type {string[]} */
  const kept = [];
  for (const [index, operation] of fnArray.entries()) {
    const given = argsArray[index];
    if (operation === OPS.save || operation === OPS.paintFormXObjectBegin) kept.push(font);
    else if (operation === OPS.restore || operation === OPS.paintFormXObjectEnd)
      font = kept.pop() ?? font;
    else if (operation === OPS.setFont) font = given?.[0];
    else if (operation === OPS.setGState)
      font = given?.[0]?.findLast?.((/** @type {any[]} */ [key]) => key === 'Font')?.[1][0] ?? font;
    else if (operation === OPS.showText && font === wanted) {
      for (const glyph of /** @type {(Glyph | number)[]} */ (given?.[0] ?? [])) {
        if (typeof glyph === 'number' || glyph.accent || !glyph.isInFont) continue;
        // Two letters in one sign, and a space that does not break.
        const word = glyph.unicode.replace(/[\ufb00-\ufb06\u00a0]/g, (sign) =>
          sign.normalize('NFKC'),
        );
        const { originalCharCode: code, fontChar: sign, width } = glyph;
        if (code === undefined || !word || known.has(word)) continue;
        known.set(word, { code, sign, width });
      }
    }
  }
  return known;
}

/**
 * Finds the colours of words and of what is behind them, in a picture of only this part of the page.
 *
 * @param {Page} page The page.
 * @param {Run} run The words.
 * @returns {Promise<{ color: string, paper: string }>} The colours.
 */
async function readColors(page, { space }) {
  const whole = page.getViewport({ scale: 1 });
  const [a = 0, b = 0] = whole.convertToViewportPoint(space[0], space[1]);
  const [c = 0, d = 0] = whole.convertToViewportPoint(space[2], space[3]);
  const [width, height] = [Math.abs(c - a), Math.abs(d - b)];
  const scale = Math.min(SHARP, WIDEST / Math.max(width, height, 1));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const viewport = page.getViewport({
    scale,
    offsetX: -Math.min(a, c) * scale,
    offsetY: -Math.min(b, d) * scale,
  });
  await page.render({
    canvas,
    viewport,
    background: 'white',
    annotationMode: AnnotationMode.DISABLE,
  }).promise;
  const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data;
  canvas.width = 0;
  return colorsOf(pixels ?? new Uint8ClampedArray([255, 255, 255, 255]));
}

/**
 * Finds the colour that a picture has most, and the one that differs most from it.
 *
 * @param {Uint8ClampedArray} pixels Red, green, blue and alpha for each pixel.
 * @returns {{ color: string, paper: string }} The colour that differs, and the usual one.
 */
export function colorsOf(pixels) {
  /** @type {Map<number, number>} */
  const counts = new Map();
  for (let at = 0; at < pixels.length; at += 4) {
    const color = ((pixels[at] ?? 0) << 16) | ((pixels[at + 1] ?? 0) << 8) | (pixels[at + 2] ?? 0);
    counts.set(color, (counts.get(color) ?? 0) + 1);
  }
  const most = (/** @type {[number, number][]} */ list) =>
    list.reduce((best, item) => (item[1] > best[1] ? item : best), [0, 0])[0];
  const all = [...counts];
  const paper = most(all);
  const distance = (/** @type {number} */ color) =>
    Math.hypot(...[16, 8, 0].map((part) => ((color >> part) & 255) - ((paper >> part) & 255)));
  const farthest = all.reduce((far, [color]) => Math.max(far, distance(color)), 0);
  // The edges of letters are mixed with the paper, so what is seen most often near the end counts.
  const color = farthest === 0 ? 0 : most(all.filter(([it]) => distance(it) > farthest * 0.9));
  const nameOf = (/** @type {number} */ value) => `#${value.toString(16).padStart(6, '0')}`;
  return { color: nameOf(color), paper: nameOf(paper) };
}
