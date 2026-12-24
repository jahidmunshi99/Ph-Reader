/**
 * @file What redaction needs from PDF.js: where words are on pages that are not drawn, pictures of
 * pages, and a look through a new file for words that should be gone.
 */
import { AnnotationMode } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { pageAt } from './arranged.js';
import { listAttachments } from './extras.js';
import { findOnPage, joinItems, toPattern } from './text-search.js';

/**
 * @typedef {import('./engine.js').Pdf} Pdf
 * @typedef {import('./text-search.js').Match} Match
 * @typedef {import('../native/marks.js').Mark['rect']} Rect
 *
 * @typedef {object} Leftover Words that were marked and are still in the file somewhere.
 * @property {string} words The words.
 * @property {number[]} pages Pages whose text has them.
 * @property {('comments' | 'bookmarks' | 'properties')[]} places Other places.
 */

/** Pixels for each point of 1/72 inch: 200 dots per inch. */
const SCALE = 200 / 72;
/** The longest side of a picture in pixels, for pages as large as a plan. */
const LONGEST_SIDE = 6000;
/** How well a JPEG keeps the page. */
const QUALITY = 0.92;
/** Shorter words are in every text. */
const SHORTEST = 3;

/**
 * Finds where matches of a search are.
 *
 * @param {Pdf} pdf The document.
 * @param {Match[]} matches The matches; their pages are positions.
 * @returns {Promise<{ page: number, rects: Rect[], text: string }[]>} The lasting numbers of the pages
 *   and the places.
 */
export async function placesOfMatches(pdf, matches) {
  const context = document.createElement('canvas').getContext('2d');
  const found = [];
  for (const [position, onPage] of Map.groupBy(matches, ({ page }) => page)) {
    const page = await pdf.getPage(position);
    const { items, styles } = await page.getTextContent({ disableNormalization: true });
    const pieces = items.flatMap((item) => ('str' in item && item.str ? [item] : []));
    for (const { from, to, words } of onPage) {
      /** @type {Rect[]} */
      const rects = [];
      for (let index = from.item; index <= to.item; index++) {
        const piece = pieces[index];
        if (!piece) continue;
        const style = styles[piece.fontName];
        const start = index === from.item ? from.offset : 0;
        const end = index === to.item ? to.offset + 1 : piece.str.length;
        // How wide the letters of one font are to each other is nearly the same in a similar one,
        // which is also how the text on the pages is laid out for choosing it.
        const share = (/** @type {number} */ count) => {
          if (count >= piece.str.length) return 1;
          if (!context) return count / piece.str.length;
          context.font = `100px ${style?.fontFamily ?? 'sans-serif'}`;
          const all = context.measureText(piece.str).width || 1;
          return context.measureText(piece.str.slice(0, count)).width / all;
        };
        const rect = style?.vertical
          ? rectOf(piece, [0, 1], [-0.5, 0.5], true)
          : rectOf(piece, [share(start), share(end)], [style?.descent, style?.ascent]);
        if (rect[2] - rect[0] > 0.01 && rect[3] - rect[1] > 0.01) rects.push(rect);
      }
      if (rects.length > 0) found.push({ page: pageAt(pdf, position).page, rects, text: words });
    }
  }
  return found;
}

/**
 * Finds the place of a part of a piece of text.
 *
 * @param {{ transform: number[], width: number, height: number }} piece The piece.
 * @param {[number, number]} part From where to where, from 0 to 1.
 * @param {[number | undefined, number | undefined]} reach How far letters go down and up, for each
 *   unit of their size.
 * @param {boolean} [isVertical] Whether it is written from top to bottom.
 * @returns {Rect} The space around it, in the units of the page.
 */
function rectOf({ transform, width, height }, [from, to], [down = -0.2, up = 0.9], isVertical) {
  const [a = 1, b = 0, c = 0, d = 1, e = 0, f = 0] = transform;
  const size = Math.hypot(c, d) || height;
  const along = Math.hypot(a, b) || 1;
  const across = Math.hypot(c, d) || 1;
  const ways = isVertical
    ? { from: 0, to: -height, down: down * size, up: up * size }
    : { from: from * width, to: to * width, down: down * size, up: up * size };
  const point = (/** @type {number} */ x, /** @type {number} */ y) => [
    e + (x * a) / along + (y * c) / across,
    f + (x * b) / along + (y * d) / across,
  ];
  const corners = isVertical
    ? [point(ways.down, 0), point(ways.up, ways.to)]
    : [
        point(ways.from, ways.down),
        point(ways.to, ways.down),
        point(ways.from, ways.up),
        point(ways.to, ways.up),
      ];
  const xs = corners.map(([x = 0]) => x);
  const ys = corners.map(([, y = 0]) => y);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/**
 * Draws a page as a picture that can take its place. Comments and fields are not on it, because they
 * stay what they are.
 *
 * @param {Pdf} pdf The document with its changes.
 * @param {number} position The page, from 1.
 * @returns {Promise<import('../native/pictures.js').PictureData>} The picture, without the turn that
 *   the page asks for.
 * @throws {Error} When the page cannot be drawn.
 */
export async function drawWholePage(pdf, position) {
  const page = await pdf.getPage(position);
  const { width, height } = page.getViewport({ scale: 1, rotation: 0 });
  const viewport = page.getViewport({
    scale: Math.min(SCALE, LONGEST_SIDE / Math.max(width, height)),
    rotation: 0,
  });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  await page.render({
    canvas,
    viewport,
    background: 'white',
    intent: 'print',
    annotationMode: AnnotationMode.DISABLE,
  }).promise;
  /** @type {Blob | null} */
  const blob = await new Promise((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', QUALITY);
  });
  const about = { width: canvas.width, height: canvas.height, isJpeg: true, isGray: false };
  canvas.width = 0;
  page.cleanup();
  if (!blob) throw new Error(`page ${position} has no picture`);
  return { ...about, data: new Uint8Array(await blob.arrayBuffer()), alpha: new Uint8Array() };
}

/**
 * Looks through a whole file for words. The native side has made sure that nothing is left in the
 * marked places; this finds the same words elsewhere, with another program.
 *
 * @param {Pdf} pdf The new file.
 * @param {string[]} texts The words that were marked.
 * @returns {Promise<{ leftovers: Leftover[], attachments: number }>} What was found, and how many
 *   attached files were not looked into.
 */
export async function findLeftovers(pdf, texts) {
  const wanted = [...new Set(texts.map((text) => text.replace(/\s+/g, ' ').trim()))]
    .filter((text) => text.length >= SHORTEST)
    .flatMap((words) => {
      const pattern = toPattern(words, { isExact: false, isWholeWord: false });
      return pattern
        ? [{ pattern, words, pages: new Set(), places: /** @type {Set<string>} */ (new Set()) }]
        : [];
    });
  const look = (/** @type {string} */ text, /** @type {number | string} */ place) => {
    const whole = joinItems([{ str: text, hasEOL: false }]);
    for (const { pattern, pages, places } of wanted) {
      if (findOnPage(whole, 1, pattern, false).length === 0) continue;
      if (typeof place === 'number') pages.add(place);
      else places.add(place);
    }
  };
  if (wanted.length > 0) {
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const { items } = await page.getTextContent({ disableNormalization: true });
      look(joinItems(items.flatMap((item) => ('str' in item ? [item] : []))).text, number);
      for (const annotation of await page.getAnnotations()) {
        const { contentsObj, fieldValue, unsafeUrl, richText } = annotation;
        const said = [contentsObj?.str, richText?.str, unsafeUrl, [fieldValue].flat().join('\n')];
        look(said.filter((item) => typeof item === 'string').join('\n'), 'comments');
      }
      page.cleanup();
    }
    look(titlesOf((await pdf.getOutline()) ?? []), 'bookmarks');
    const { info, metadata } = await pdf.getMetadata();
    const known = Object.values(/** @type {Record<string, unknown>} */ (info));
    const about = known.filter((item) => typeof item === 'string');
    look([...about, metadata?.getRaw() ?? ''].join('\n'), 'properties');
  }
  const leftovers = wanted
    .filter(({ pages, places }) => pages.size + places.size > 0)
    .map(({ words, pages, places }) => ({ words, pages: [...pages], places: [...places] }));
  return {
    leftovers: /** @type {Leftover[]} */ (leftovers),
    attachments: (await listAttachments(pdf)).length,
  };
}

/** @typedef {{ title: string, items: Bookmark[] }} Bookmark */

/**
 * Joins the words of all bookmarks.
 *
 * @param {Bookmark[]} bookmarks The bookmarks.
 * @returns {string} One line for each.
 */
function titlesOf(bookmarks) {
  return bookmarks.map(({ title, items }) => `${title}\n${titlesOf(items)}`).join('');
}
