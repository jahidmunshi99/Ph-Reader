/**
 * @file Where pages lie on paper. Everything is in points of 1/72 inch, from the upper left corner.
 */

/**
 * @typedef {{ width: number, height: number }} Size
 * @typedef {{ left: number, top: number, right: number, bottom: number }} Margins
 *
 * @typedef {object} Arrangement How pages are put on paper.
 * @property {Size} paper The paper, upright as the printer takes it.
 * @property {Margins} margins The edges of it that the printer cannot reach.
 * @property {'auto' | 'portrait' | 'landscape'} direction How it lies. `auto` is as the pages are.
 * @property {number} perSheet Pages on each side of paper, one of {@link PER_SHEET}.
 * @property {number | null} scale 1 for the real size, or null to fit the pages. Several pages on a
 *   sheet are always fitted.
 *
 * @typedef {object} Layout One side of paper.
 * @property {number} width Its width as it lies.
 * @property {number} height Its height as it lies.
 * @property {boolean} isTurned Whether it lies on its side, seen from how the printer takes it.
 * @property {Margins} margins What the printer cannot reach.
 * @property {(Size & { x: number, y: number })[]} places Where the pages are. A page in its real size
 *   can be larger than the paper.
 */

/** How many pages one side of paper can have. */
export const PER_SHEET = /** @type {const} */ ([1, 2, 4, 6, 9, 16]);

/** What most printers cannot reach, for when the printer is not known: a quarter of an inch. */
export const USUAL_MARGINS = Object.freeze({ left: 18, top: 18, right: 18, bottom: 18 });

/** Space between pages on the same sheet. */
const GAP = 9;

/**
 * Divides pages into sides of paper.
 *
 * @param {readonly number[]} pages The pages.
 * @param {number} perSheet How many come on each side.
 * @returns {number[][]} The pages of every side.
 */
export function dividePages(pages, perSheet) {
  return Array.from({ length: Math.ceil(pages.length / perSheet) }, (_, index) =>
    pages.slice(index * perSheet, (index + 1) * perSheet),
  );
}

/**
 * Puts pages on one side of paper.
 *
 * @param {readonly Size[]} pages The sizes of its pages; at least one.
 * @param {Arrangement} arrangement How.
 * @returns {Layout} Where they are.
 */
export function layOut(pages, { paper, margins, direction, perSheet, scale }) {
  const isPaperWide = paper.width > paper.height;
  const ways = { auto: [false, true], portrait: [false], landscape: [true] }[direction].map(
    (isWide) => sideOf(paper, margins, isWide !== isPaperWide),
  );
  if (perSheet === 1) {
    const page = /** @type {Size} */ (pages[0]);
    const isWide = page.width > page.height;
    const side = ways.find(({ width, height }) => width > height === isWide) ?? ways[0];
    return placeOne(page, /** @type {Side} */ (side), scale);
  }
  // Of all rows and columns the one with the largest pages; the first one when they are the same.
  let best = /** @type {{ layout: Layout, size: number } | null} */ (null);
  for (const side of ways) {
    for (let columns = 1; columns <= perSheet; columns++) {
      if (perSheet % columns !== 0) continue;
      const found = placeMany(pages, side, columns, perSheet / columns);
      if (!best || found.size > best.size * 1.001) best = found;
    }
  }
  return /** @type {NonNullable<typeof best>} */ (best).layout;
}

/** @typedef {Omit<Layout, 'places'>} Side */

/**
 * Lays the paper down.
 *
 * @param {Size} paper The paper, upright.
 * @param {Margins} margins Its margins, upright.
 * @param {boolean} isTurned Whether it lies on its side.
 * @returns {Side} The paper.
 */
function sideOf({ width, height }, margins, isTurned) {
  if (!isTurned) return { width, height, isTurned, margins };
  // Printers turn it to the left or to the right, so the larger margin counts on both sides.
  const across = Math.max(margins.top, margins.bottom);
  const down = Math.max(margins.left, margins.right);
  const turned = { left: across, right: across, top: down, bottom: down };
  return { width: height, height: width, isTurned, margins: turned };
}

/**
 * Finds the part of the paper that can be printed on.
 *
 * @param {Side} side The paper.
 * @returns {Size & { x: number, y: number }} The part.
 */
function areaOf({ width, height, margins }) {
  return {
    x: margins.left,
    y: margins.top,
    width: Math.max(1, width - margins.left - margins.right),
    height: Math.max(1, height - margins.top - margins.bottom),
  };
}

/**
 * Puts a page in the middle of a space.
 *
 * @param {Size} page The page.
 * @param {Size & { x: number, y: number }} space The space.
 * @param {number} scale How large it becomes.
 * @returns {Size & { x: number, y: number }} Its place.
 */
function center(page, space, scale) {
  const width = page.width * scale;
  const height = page.height * scale;
  return {
    x: space.x + (space.width - width) / 2,
    y: space.y + (space.height - height) / 2,
    width,
    height,
  };
}

const fit = (/** @type {Size} */ page, /** @type {Size} */ space) =>
  Math.min(space.width / page.width, space.height / page.height);

/**
 * Puts one page on the paper.
 *
 * @param {Size} page The page.
 * @param {Side} side The paper.
 * @param {number | null} scale Its size, or null to fit it.
 * @returns {Layout} The side.
 */
function placeOne(page, side, scale) {
  const area = areaOf(side);
  const paper = { x: 0, y: 0, width: side.width, height: side.height };
  const place = scale ? center(page, paper, scale) : center(page, area, fit(page, area));
  return { ...side, places: [place] };
}

/**
 * Puts several pages on the paper, row after row.
 *
 * @param {readonly Size[]} pages The pages; there can be less than there is space for.
 * @param {Side} side The paper.
 * @param {number} columns Pages beside each other.
 * @param {number} rows Pages below each other.
 * @returns {{ layout: Layout, size: number }} The side, and how large the pages are together.
 */
function placeMany(pages, side, columns, rows) {
  const area = areaOf(side);
  const width = Math.max(1, (area.width - GAP * (columns - 1)) / columns);
  const height = Math.max(1, (area.height - GAP * (rows - 1)) / rows);
  let size = 0;
  const places = pages.map((page, index) => {
    const space = {
      x: area.x + (index % columns) * (width + GAP),
      y: area.y + Math.floor(index / columns) * (height + GAP),
      width,
      height,
    };
    const scale = fit(page, space);
    size += scale;
    return center(page, space, scale);
  });
  return { layout: { ...side, places }, size };
}
