/**
 * @file Finds the words that the person has chosen on the pages.
 */
import { rectAround } from '../../services/marks/geometry.js';
import { toPage } from '../../services/pdf/mark-layers.js';

/**
 * @typedef {import('../../services/pdf/mark-layers.js').MarkLayer} MarkLayer
 *
 * @typedef {object} ChosenWords The chosen words of one page.
 * @property {number} page The page.
 * @property {number} turns Its turns.
 * @property {number[][]} quads Corners of each line: top left, top right, bottom left, bottom right.
 * @property {import('../../services/native/marks.js').Mark['rect']} rect The space around them.
 * @property {string} text The words, with one space between them.
 */

/**
 * Finds where the chosen words are in the window.
 *
 * @param {Element} page The page.
 * @returns {DOMRect[]} One place for each line, from the first to the last.
 */
function placesOn(page) {
  /** @type {DOMRect[]} */
  const places = [];
  for (const part of partsOn(page)) {
    const place = part.getBoundingClientRect();
    if (place.width > 0 && place.height > 0) join(places, place);
  }
  return places;
}

/**
 * Finds the chosen parts of the text of a page.
 *
 * @param {Element} page The page.
 * @returns {Range[]} One for each piece of text.
 */
function partsOn(page) {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return [];
  const range = selection.getRangeAt(0);
  const text = page.querySelector('.textLayer');
  if (!text || !range.intersectsNode(text)) return [];
  /** @type {Range[]} */
  const parts = [];
  const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!range.intersectsNode(node)) continue;
    const part = document.createRange();
    part.selectNodeContents(node);
    if (node === range.startContainer) part.setStart(node, range.startOffset);
    if (node === range.endContainer) part.setEnd(node, range.endOffset);
    parts.push(part);
  }
  return parts;
}

/**
 * Adds a place to the line before it when it stands beside it.
 *
 * @param {DOMRect[]} places The places so far.
 * @param {DOMRect} place The next one.
 */
function join(places, place) {
  const before = places.at(-1);
  if (before) {
    const shared = Math.min(before.bottom, place.bottom) - Math.max(before.top, place.top);
    const gap = Math.max(place.left - before.right, before.left - place.right);
    const height = Math.min(before.height, place.height);
    if (shared > height * 0.6 && gap < height * 1.5) {
      const [left, top] = [Math.min(before.left, place.left), Math.min(before.top, place.top)];
      const right = Math.max(before.right, place.right);
      const bottom = Math.max(before.bottom, place.bottom);
      places[places.length - 1] = new DOMRect(left, top, right - left, bottom - top);
      return;
    }
  }
  places.push(place);
}

/**
 * Finds the chosen words.
 *
 * @param {MarkLayer[]} layers The pages that are drawn.
 * @returns {ChosenWords[]} The words of every page that has some.
 */
export function chosenWords(layers) {
  return layers
    .toSorted((a, b) => a.position - b.position)
    .flatMap((layer) => {
      const page = layer.element.parentElement;
      const places = page ? placesOn(page) : [];
      if (places.length === 0) return [];
      const quads = places.map(({ left, top, right, bottom }) => {
        // When the person turned the view, the words lie on their side.
        const around = [
          [left, top],
          [right, top],
          [right, bottom],
          [left, bottom],
        ];
        const corner = (/** @type {number} */ index) => {
          const [x = 0, y = 0] = around[(index + layer.viewTurns) % 4] ?? [];
          return toPage(layer, x, y).map((value) => Math.round(value * 1000) / 1000);
        };
        return [corner(0), corner(1), corner(3), corner(2)].flat();
      });
      const text = page ? partsOn(page).map(String).join(' ').replace(/\s+/g, ' ').trim() : '';
      const rect = rectAround(quads.flat());
      return [{ page: layer.page, turns: layer.turns, quads, rect, text }];
    });
}

/**
 * Finds the end of the chosen words, for tools beside them.
 *
 * @param {HTMLElement} area The scrolling page area.
 * @returns {DOMRect | null} The last line, or null when no words of a page are chosen.
 */
export function endOfChosenWords(area) {
  const pages = [...area.querySelectorAll('.page')];
  return pages.flatMap(placesOn).at(-1) ?? null;
}
