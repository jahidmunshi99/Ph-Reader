/**
 * @file Places and sizes of marks. Everything is in the units of the page, from its lower left corner,
 * before the page is turned. `turns` says how often the page is turned to the right by a quarter when
 * it is shown.
 */
import { breakLines, LINE_HEIGHT, measure, PADDING } from './text.js';

/**
 * @typedef {import('../native/marks.js').Mark} Mark
 * @typedef {Mark['rect']} Rect Left, bottom, right and top.
 * @typedef {[number, number]} Point
 */

/**
 * Tells if something is a new object on a page and not a mark over it.
 *
 * @param {Mark} mark The mark or object.
 * @returns {boolean} True for objects.
 */
export function isObject({ box }) {
  return box !== undefined;
}

/** Side of a note. */
export const NOTE_SIZE = 20;
/** Smallest side of a mark. */
const SMALLEST = 8;
/** Height of the letters of a stamp, as a part of its height. */
const STAMP_LETTERS = 0.5;
/** Length of the head of an arrow for each unit of its width, as in `appearance.rs`. */
const HEAD = 4.5;

/**
 * Tells if a mark can be put somewhere else. Marks on words belong to them.
 *
 * @param {Mark} mark The mark.
 * @returns {boolean} True when it can be moved.
 */
export function isMovable({ kind }) {
  return !['highlight', 'underline', 'strikeThrough', 'other', 'hidden'].includes(kind);
}

/**
 * Finds the corner that the person sees at the top left.
 *
 * @param {Rect} rect The space.
 * @param {number} turns Turns of the page.
 * @returns {Point} The corner.
 */
export function topLeft([left, bottom, right, top], turns) {
  const corners = /** @type {Point[]} */ ([
    [left, top],
    [left, bottom],
    [right, bottom],
    [right, top],
  ]);
  return corners[turns % 4] ?? [left, top];
}

/**
 * Makes a space from the corner that the person sees at the top left.
 *
 * @param {Point} corner The corner.
 * @param {number} width Width as the person sees it.
 * @param {number} height Height as the person sees it.
 * @param {number} turns Turns of the page.
 * @returns {Rect} The space.
 */
export function uprightRect([x, y], width, height, turns) {
  const rects = /** @type {Rect[]} */ ([
    [x, y - height, x + width, y],
    [x, y, x + height, y + width],
    [x - width, y, x, y + height],
    [x - height, y - width, x, y],
  ]);
  return rects[turns % 4] ?? [x, y - height, x + width, y];
}

/**
 * Gives the width and height as the person sees them.
 *
 * @param {Rect} rect The space.
 * @param {number} turns Turns of the page.
 * @returns {{ width: number, height: number }} The size.
 */
export function sizeOf([left, bottom, right, top], turns) {
  const [width, height] = [right - left, top - bottom];
  return turns % 2 === 0 ? { width, height } : { width: height, height: width };
}

/**
 * Makes the SVG matrix for something drawn from its top left corner down, so that it stands upright
 * in its space.
 *
 * @param {Rect} rect The space.
 * @param {number} turns Turns of the page.
 * @returns {string} The matrix.
 */
export function uprightMatrix(rect, turns) {
  const [x, y] = topLeft(rect, turns);
  const [a, b, c, d] = [
    [1, 0, 0, -1],
    [0, 1, 1, 0],
    [-1, 0, 0, 1],
    [0, -1, -1, 0],
  ][turns % 4] ?? [1, 0, 0, -1];
  return `matrix(${a} ${b} ${c} ${d} ${x} ${y})`;
}

/**
 * Finds the space around points.
 *
 * @param {number[]} points x and y in turn.
 * @param {number} margin Free space around them.
 * @returns {Rect} The space.
 */
export function rectAround(points, margin = 0) {
  const xs = points.filter((_, index) => index % 2 === 0);
  const ys = points.filter((_, index) => index % 2 === 1);
  const least = (/** @type {number[]} */ list) => list.reduce((a, b) => Math.min(a, b));
  const most = (/** @type {number[]} */ list) => list.reduce((a, b) => Math.max(a, b));
  return [least(xs) - margin, least(ys) - margin, most(xs) + margin, most(ys) + margin];
}

/**
 * Works out again what follows from the rest of a mark: the space around its lines, or how its words
 * are broken and how high they are.
 *
 * @param {Mark} mark The mark.
 * @returns {Mark} The complete mark.
 */
export function complete(mark) {
  const { turns } = mark;
  if (mark.kind === 'drawing') {
    return { ...mark, rect: rectAround(mark.strokes.flat(), mark.width / 2 + 0.5) };
  }
  if (mark.line) {
    const head = mark.kind === 'arrow' ? HEAD * Math.max(mark.width, 1) : 0;
    return { ...mark, rect: rectAround(mark.line, mark.width / 2 + head * 0.5 + 0.5) };
  }
  const { width, height } = sizeOf(mark.rect, turns);
  if (mark.kind === 'textBox') {
    const widthOf = (/** @type {string} */ words) => measure(words, mark.fontSize, mark);
    if (mark.replaces) {
      // The lines are those of the page, and as long as their words.
      const lines = mark.text.split('\n');
      const longest = mark.own ? mark.own.width * mark.fontSize : Math.max(...lines.map(widthOf));
      const [wide, high] = [longest, lines.length * LINE_HEIGHT * mark.fontSize];
      const corner = topLeft(mark.rect, turns);
      const rect = uprightRect(corner, wide + 2 * PADDING, high + 2 * PADDING, turns);
      return { ...mark, lines, rect };
    }
    const lines = breakLines(mark.text, width - 2 * PADDING, widthOf);
    const full = lines.length * LINE_HEIGHT * mark.fontSize + 2 * PADDING;
    return { ...mark, lines, rect: uprightRect(topLeft(mark.rect, turns), width, full, turns) };
  }
  if (mark.kind === 'stamp') {
    const fontSize = height * STAMP_LETTERS;
    return {
      ...mark,
      fontSize,
      textWidth: measure(mark.lines[0] ?? '', fontSize, { isBold: true }),
    };
  }
  return mark;
}

/**
 * Moves a mark. It stays on the page.
 *
 * @param {Mark} mark The mark.
 * @param {Point} by How far.
 * @param {Rect} page The page.
 * @returns {Mark} The mark in its new place.
 */
export function moveMark(mark, [x, y], page) {
  const [left, bottom, right, top] = mark.rect;
  const dx = Math.max(page[0] - left, Math.min(page[2] - right, x));
  const dy = Math.max(page[1] - bottom, Math.min(page[3] - top, y));
  const move = (/** @type {number[]} */ points) =>
    points.map((value, index) => value + (index % 2 === 0 ? dx : dy));
  return {
    ...mark,
    rect: [left + dx, bottom + dy, right + dx, top + dy],
    strokes: mark.strokes.map(move),
    line: mark.line && move(mark.line),
  };
}

/**
 * Moves one side or corner of a mark, or one end of a line.
 *
 * @param {Mark} mark The mark.
 * @param {[-1 | 0 | 1, -1 | 0 | 1]} handle Which one: -1 is left or bottom, 1 right or top. For a
 *   line -1 is its beginning and 1 its end.
 * @param {Point} by How far.
 * @returns {Mark} The mark with its new size.
 */
export function resizeMark(mark, [side, edge], [x, y]) {
  if (mark.line) {
    const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = mark.line;
    const line = side < 0 ? [x1 + x, y1 + y, x2, y2] : [x1, y1, x2 + x, y2 + y];
    return complete({ ...mark, line });
  }
  const [left, bottom, right, top] = mark.rect;
  const [width, height] = [right - left, top - bottom];
  let wide = Math.max(SMALLEST, width + side * x);
  let high = Math.max(SMALLEST, height + edge * y);
  if (mark.kind === 'stamp' || mark.kind === 'image') {
    // They keep their shape.
    const factors = [wide / width, high / height];
    const factor = factors.toSorted((a, b) => Math.abs(b - 1) - Math.abs(a - 1))[0] ?? 1;
    [wide, high] = [width * factor, height * factor];
  }
  const newLeft = side < 0 ? right - wide : left;
  const newBottom = edge < 0 ? top - high : bottom;
  /** @type {Rect} */
  const rect = [newLeft, newBottom, newLeft + wide, newBottom + high];
  const strokes = mark.strokes.map((stroke) =>
    stroke.map((value, index) =>
      index % 2 === 0
        ? newLeft + ((value - left) / width) * wide
        : newBottom + ((value - bottom) / height) * high,
    ),
  );
  return complete({ ...mark, rect, strokes });
}

/**
 * Tells where an object stands as the person sees it.
 *
 * @param {Mark} mark The object.
 * @returns {{ x: number, y: number, width: number, height: number }} From the left and the top of
 *   the page, and its size.
 */
export function placeOf(mark) {
  const [left, bottom, right, top] = mark.box ?? [0, 0, 0, 0];
  const [x, y] = topLeft(mark.rect, mark.turns);
  const [fromLeft, fromTop] = [
    [x - left, top - y],
    [y - bottom, x - left],
    [right - x, y - bottom],
    [top - y, right - x],
  ][mark.turns % 4] ?? [0, 0];
  return { x: fromLeft ?? 0, y: fromTop ?? 0, ...sizeOf(mark.rect, mark.turns) };
}

/**
 * Turns a way that the person sees into a way on the page.
 *
 * @param {Point} way To the right and up.
 * @param {number} turns Turns of the page.
 * @returns {Point} The way in the units of the page.
 */
export function turnBack([x, y], turns) {
  const ways = /** @type {Point[]} */ ([
    [x, y],
    [-y, x],
    [-x, -y],
    [y, -x],
  ]);
  return ways[turns % 4] ?? [x, y];
}

/**
 * Puts an object where the person typed. It stays on the page.
 *
 * @param {Mark} mark The object.
 * @param {Partial<{ x: number, y: number, width: number, height: number }>} change What is different.
 * @returns {Mark} The object. An image keeps its shape, and the height of a text box follows from its
 *   words.
 */
export function placeAt(mark, change) {
  const before = placeOf(mark);
  const wanted = { ...before, ...change };
  if (change.width !== undefined || change.height !== undefined) {
    let [width, height] = [Math.max(1, wanted.width), Math.max(1, wanted.height)];
    if (mark.kind === 'image') {
      const factor = change.width === undefined ? height / before.height : width / before.width;
      [width, height] = [before.width * factor, before.height * factor];
    }
    const rect = uprightRect(topLeft(mark.rect, mark.turns), width, height, mark.turns);
    return complete({ ...mark, rect });
  }
  const way = turnBack([wanted.x - before.x, before.y - wanted.y], mark.turns);
  return moveMark(mark, way, mark.box ?? mark.rect);
}

/**
 * Lists the handles that change the size of a mark.
 *
 * @param {Mark} mark The mark.
 * @returns {[-1 | 0 | 1, -1 | 0 | 1][]} The handles.
 */
export function handlesOf(mark) {
  if (mark.kind === 'note' || mark.replaces || !isMovable(mark)) return [];
  if (mark.line) return [[-1, 0], [1, 0]]; // prettier-ignore
  // The height of a text box follows from its words.
  if (mark.kind === 'textBox') return mark.turns % 2 === 0 ? [[-1, 0], [1, 0]] : [[0, -1], [0, 1]]; // prettier-ignore
  return [[-1, -1], [-1, 1], [1, -1], [1, 1]]; // prettier-ignore
}

/**
 * Leaves out points of a line drawn by hand that do not change how it looks.
 *
 * @param {number[]} points x and y in turn.
 * @param {number} [tolerance] How far the line may differ.
 * @returns {number[]} Fewer points, rounded.
 */
export function simplify(points, tolerance = 0.35) {
  const count = points.length / 2;
  const keep = new Set([0, count - 1]);
  const parts = [[0, count - 1]];
  const at = (/** @type {number} */ index) =>
    /** @type {Point} */ ([points[index * 2], points[index * 2 + 1]]);
  for (let part = parts.pop(); part; part = parts.pop()) {
    const [from = 0, to = 0] = part;
    const [[x1, y1], [x2, y2]] = [at(from), at(to)];
    const length = Math.hypot(x2 - x1, y2 - y1);
    let farthest = 0;
    let where = -1;
    for (let index = from + 1; index < to; index++) {
      const [x, y] = at(index);
      const distance =
        length === 0
          ? Math.hypot(x - x1, y - y1)
          : Math.abs((x2 - x1) * (y1 - y) - (x1 - x) * (y2 - y1)) / length;
      if (distance > farthest) [farthest, where] = [distance, index];
    }
    if (farthest <= tolerance) continue;
    keep.add(where);
    parts.push([from, where], [where, to]);
  }
  return [...keep]
    .sort((a, b) => a - b)
    .flatMap((index) => at(index).map((value) => Math.round(value * 100) / 100));
}

/**
 * Tells if a point is on words that are marked.
 *
 * @param {Mark} mark The mark.
 * @param {Point} point The point.
 * @returns {boolean} True when it is inside.
 */
export function isOnWords(mark, [x, y]) {
  return mark.quads.some((quad) => {
    const [left, bottom, right, top] = rectAround(quad, 1);
    return x >= left && x <= right && y >= bottom && y <= top;
  });
}
