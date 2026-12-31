/**
 * @file What the review tools do: takes a tool, marks the chosen words, and puts new marks on a page.
 * The page area tells here which pages it shows.
 */
import i18next from 'i18next';
import {
  complete,
  moveMark,
  NOTE_SIZE,
  turnBack,
  uprightRect,
} from '../../services/marks/geometry.js';
import { newId } from '../../services/marks/replay.js';
import { measure } from '../../services/marks/text.js';
import { toPage, toScreen } from '../../services/pdf/mark-layers.js';
import { edit, startEdits, useEditsStore } from '../../stores/edits-store.js';
import { selectMark, takeTool, useReviewStore } from '../../stores/review-store.js';
import { commentName, useSettingsStore } from '../../stores/settings-store.js';
import { openWorkspace } from '../../stores/window-store.js';
import { shownDocument } from '../reader/reader-actions.js';
import { emptyWords } from '../edit/words-actions.js';
import { chosenWords } from './chosen-words.js';

/**
 * @typedef {import('../../services/native/marks.js').Mark} Mark
 * @typedef {import('../../services/pdf/mark-layers.js').MarkLayer} MarkLayer
 * @typedef {import('../../stores/review-store.js').Tool} Tool
 * @typedef {import('../../stores/review-store.js').WordTool} WordTool
 */

/** Size of a new mark that was placed with a click or the keyboard. */
const FIRST_SIZE = { width: 140, height: 80 };
/** Height of a new stamp and the space beside its word. */
const STAMP = { height: 40, side: 14 };
/** Size of the words in a new text box. */
const FONT_SIZE = 12;

/** @type {MarkLayer[]} */
let shownLayers = [];

/**
 * Remembers which pages are drawn.
 *
 * @param {MarkLayer[]} layers Their layers.
 */
export function registerLayers(layers) {
  shownLayers = layers;
}

/**
 * Gives the pages that are drawn.
 *
 * @returns {MarkLayer[]} Their layers.
 */
export function drawnLayers() {
  return shownLayers;
}

/**
 * Finds the middle of the part of a page that can be seen.
 *
 * @param {number} position Where the page is, from 1.
 * @returns {{ layer: MarkLayer, point: [number, number] } | null} The page and the point in its
 *   units, or null when it is not drawn yet.
 */
export function middleOf(position) {
  const layer = shownLayers.find((item) => item.position === position);
  const area = layer?.element.closest('[data-region]')?.getBoundingClientRect();
  if (!layer || !area) return null;
  const place = toScreen(layer, layer.box);
  const middle = (/** @type {[number, number, number, number]} */ [a, b, c, d]) =>
    (Math.max(a, c) + Math.min(b, d)) / 2;
  const x = middle([area.left, area.right, place.left, place.right]);
  const y = middle([area.top, area.bottom, place.top, place.bottom]);
  return { layer, point: toPage(layer, x, y) };
}

/**
 * Tells if a tool is for words.
 *
 * @param {Tool | null} tool The tool.
 * @returns {tool is WordTool} True for highlight, underline and strike through.
 */
export function isWordTool(tool) {
  return tool === 'highlight' || tool === 'underline' || tool === 'strikeThrough';
}

/**
 * Takes a tool, or puts it away when it is in use. When words are chosen, a tool for words marks them
 * at once instead.
 *
 * @param {Tool} tool The tool.
 * @param {import('../../stores/review-store.js').Stamp} [stamp] The word, for a stamp.
 */
export function startTool(tool, stamp) {
  openWorkspace('review');
  if (isWordTool(tool) && chosenWords(shownLayers).length > 0) {
    void markChosenWords(tool);
    return;
  }
  const { tool: current } = useReviewStore.getState();
  takeTool(current === tool && !stamp ? null : tool, stamp);
}

/**
 * Marks the words that the person has chosen on the pages.
 *
 * @param {WordTool} kind How.
 * @param {boolean} [isWriting] Goes to the comment of the mark.
 */
export async function markChosenWords(kind, isWriting = false) {
  const document = shownDocument();
  // Read now, because the choice can be gone in a moment.
  const words = chosenWords(shownLayers);
  if (!document?.mayComment || words.length === 0) return;
  await startEdits(document.id);
  const { marker, pen } = useReviewStore.getState().style;
  const marks = words.map(({ quads, rect, page, turns }) => ({
    ...newMark(kind, { page, turns }, kind === 'highlight' ? marker : pen),
    quads,
    rect,
  }));
  edit(document.id, ...marks.map((mark) => ({ type: /** @type {const} */ ('add'), mark })));
  window.getSelection()?.removeAllRanges();
  if (marks[0] && isWriting) selectMark(marks[0].id, true);
}

/**
 * Begins a mark.
 *
 * @param {Mark['kind']} kind What it is.
 * @param {{ page: number, turns: number }} layer Its page.
 * @param {string} color Its colour.
 * @returns {Mark} The mark, without a place.
 */
export function newMark(kind, { page, turns }, color) {
  return {
    id: newId(),
    object: null,
    page,
    turns,
    kind,
    rect: [0, 0, 0, 0],
    quads: [],
    strokes: [],
    line: null,
    color,
    width: useReviewStore.getState().style.width,
    fill: null,
    font: 'sans',
    isBold: false,
    isItalic: false,
    image: null,
    fontSize: 0,
    lines: [],
    textWidth: 0,
    text: '',
    author: authorName(),
    created: new Date().toISOString(),
    replies: [],
    isResolved: false,
    isLocked: false,
  };
}

/**
 * Gives the name for new comments.
 *
 * @returns {string} The name.
 */
export function authorName() {
  return commentName(useSettingsStore.getState());
}

/**
 * Makes the mark of a tool between two points. When both are the same it gets a usual size.
 *
 * @param {Exclude<Tool, WordTool | 'drawing' | 'cover'>} tool The tool.
 * @param {MarkLayer} layer The page.
 * @param {[number, number]} from Where the person began.
 * @param {[number, number]} to Where they are now.
 * @returns {Mark} The mark.
 */
export function markBetween(tool, layer, from, to) {
  const { style, stamp } = useReviewStore.getState();
  const { turns } = layer;
  if (tool === 'note') {
    const mark = newMark('note', layer, style.marker);
    return { ...mark, rect: uprightRect(from, NOTE_SIZE, NOTE_SIZE, turns) };
  }
  if (tool === 'stamp') {
    const mark = newMark('stamp', layer, STAMP_COLORS[stamp]);
    // Words on paper stay in the language of the app that made them.
    const word = i18next.t(`review.stampWord.${stamp}`);
    const width = measure(word, STAMP.height / 2, { isBold: true }) + 2 * STAMP.side;
    const [dx, dy] = turnBack([-width / 2, STAMP.height / 2], turns);
    const rect = uprightRect([to[0] + dx, to[1] + dy], width, STAMP.height, turns);
    return fit(complete({ ...mark, width: 2, lines: [word], rect }), layer);
  }
  const mark = { ...newMark(tool, layer, style.pen), ...spaceBetween(tool, layer, from, to) };
  if (tool === 'textBox') return { ...mark, color: '#111418', width: 0, fontSize: FONT_SIZE };
  return fit(complete(mark), layer);
}

/**
 * Finds the space between two points. When both are the same it has a usual size.
 *
 * @param {Tool} tool The tool.
 * @param {MarkLayer} layer The page.
 * @param {[number, number]} from Where the person began.
 * @param {[number, number]} to Where they are now.
 * @returns {Pick<Mark, 'rect' | 'line'>} The space, and the line itself for a tool that draws one.
 */
export function spaceBetween(tool, { turns }, from, to) {
  const [x1, y1] = from;
  let [x2, y2] = to;
  if (Math.abs(x2 - x1) < 4 && Math.abs(y2 - y1) < 4) {
    const [dx, dy] = turnBack([FIRST_SIZE.width, -FIRST_SIZE.height], turns);
    [x2, y2] = [x1 + dx, y1 + dy];
  }
  return {
    rect: [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)],
    line: tool === 'line' || tool === 'arrow' ? [x1, y1, x2, y2] : null,
  };
}

/** @type {Record<import('../../stores/review-store.js').Stamp, string>} */
const STAMP_COLORS = {
  approved: '#1e7a3e',
  notApproved: '#b0123f',
  draft: '#1557b0',
  final: '#1e7a3e',
  confidential: '#b0123f',
  forComment: '#1557b0',
};

/**
 * Pushes a new mark onto the page when a part of it is outside.
 *
 * @param {Mark} mark The mark.
 * @param {Pick<MarkLayer, 'box'>} layer The page.
 * @returns {Mark} The mark.
 */
export function fit(mark, { box }) {
  return moveMark(mark, [0, 0], box);
}

/**
 * Removes the chosen mark, when that is possible.
 *
 * @param {number} id The document.
 * @param {string} markId The mark.
 */
export function removeMark(id, markId) {
  const mark = useEditsStore.getState()[id]?.now.marks.find((item) => item.id === markId);
  if (!mark || mark.isLocked) return;
  // Otherwise the words that it replaced would come back.
  if (mark.replaces) emptyWords(id, mark);
  else edit(id, { type: 'remove', id: markId });
  selectMark(null);
}

/**
 * Adds a new mark, chooses it and puts the tool away. The words of a text box and the comment of a
 * note come next.
 *
 * @param {number} id The document.
 * @param {Mark} mark The mark.
 */
export async function putMark(id, mark) {
  takeTool(null);
  if (mark.kind === 'textBox') {
    useReviewStore.setState({ newTextBox: mark });
    return;
  }
  await startEdits(id);
  edit(id, { type: 'add', mark });
  selectMark(mark.id, mark.kind === 'note');
  if (mark.kind !== 'note') focusFrame(mark.id);
}

/**
 * Moves the keyboard focus to the frame of the chosen mark, at once when it is there and otherwise
 * when it is drawn. Keys that are pressed right after a button must not be lost. When the person has
 * gone somewhere else before it is drawn, the focus stays there.
 *
 * @param {string} markId The mark.
 */
export function focusFrame(markId) {
  const focus = () => {
    const frame = document.querySelector(`.mark-layer [data-frame="${CSS.escape(markId)}"]`);
    if (frame instanceof HTMLElement) frame.focus({ preventScroll: true });
    return frame !== null;
  };
  if (focus()) return;
  const before = document.activeElement;
  requestAnimationFrame(() => {
    const now = document.activeElement;
    if (now === before || now === document.body) focus();
  });
}
