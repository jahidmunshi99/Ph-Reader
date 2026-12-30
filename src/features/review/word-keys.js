/**
 * @file Chooses words on the pages with the keyboard, as a mouse does by dragging. The browser itself
 * offers this only in text that can be written. The chosen words are the ordinary selection, so every
 * tool for words, copying and the toolbar beside them work with it.
 */

/**
 * @typedef {{ node: Text, from: number, to: number }} Word A word in a piece of text.
 * @typedef {'nextWord' | 'previousWord' | 'nextLine' | 'previousLine'} Step
 */

/** @type {Record<string, Step>} */
export const STEPS = {
  ArrowRight: 'nextWord',
  ArrowLeft: 'previousWord',
  ArrowDown: 'nextLine',
  ArrowUp: 'previousLine',
};

/**
 * Lists the words of all pages that are drawn, in the order of the text.
 *
 * @param {HTMLElement} area The scrolling page area.
 * @returns {Word[]} The words. Signs such as commas are not words.
 */
function wordsIn(area) {
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'word' });
  /** @type {Word[]} */
  const words = [];
  for (const layer of area.querySelectorAll('.textLayer')) {
    const walker = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!(node instanceof Text)) continue;
      for (const { segment, index, isWordLike } of segmenter.segment(node.data)) {
        // To WebKit, numbers are no words.
        if (isWordLike || /\p{N}/u.test(segment))
          words.push({ node, from: index, to: index + segment.length });
      }
    }
  }
  return words;
}

/**
 * Finds where a word is in the window.
 *
 * @param {Word} word The word.
 * @returns {DOMRect} Its place.
 */
function placeOf({ node, from, to }) {
  const range = document.createRange();
  range.setStart(node, from);
  range.setEnd(node, to);
  return range.getBoundingClientRect();
}

/**
 * Finds the word at an end of the selection.
 *
 * @param {Word[]} words All words.
 * @param {Node | null} node Where the end is.
 * @param {number} offset The place in it.
 * @returns {number} Its index, or -1 when the end is in no word.
 */
function indexAt(words, node, offset) {
  return words.findIndex((word) => word.node === node && word.from <= offset && offset <= word.to);
}

/**
 * Chooses from one word to another, also backwards.
 *
 * @param {Word} from The word that stays.
 * @param {Word} to The word that moves.
 * @param {boolean} isBackwards Whether the second one comes before the first one.
 */
function choose(from, to, isBackwards) {
  window
    .getSelection()
    ?.setBaseAndExtent(
      from.node,
      isBackwards ? from.to : from.from,
      to.node,
      isBackwards ? to.from : to.to,
    );
}

/**
 * Scrolls until a word can be seen.
 *
 * @param {HTMLElement} area The scrolling page area.
 * @param {Word} word The word.
 */
function reveal(area, word) {
  const box = area.getBoundingClientRect();
  const place = placeOf(word);
  const isInside =
    place.top >= box.top &&
    place.bottom <= box.top + area.clientHeight &&
    place.left >= box.left &&
    place.right <= box.left + area.clientWidth;
  if (!isInside) {
    word.node.parentElement?.scrollIntoView({ block: 'center', inline: 'nearest' });
  }
}

/**
 * Chooses the first word that can be seen.
 *
 * @param {HTMLElement} area The scrolling page area.
 * @returns {boolean} False when no word is on the screen, as on a scan.
 */
export function chooseFirstWord(area) {
  const box = area.getBoundingClientRect();
  const first = wordsIn(area).find((word) => {
    const place = placeOf(word);
    return place.width > 0 && place.top >= box.top && place.bottom <= box.bottom;
  });
  if (first) choose(first, first, false);
  return first !== undefined;
}

/**
 * Goes from the chosen words to others.
 *
 * @param {HTMLElement} area The scrolling page area.
 * @param {Step} step Where to.
 * @param {boolean} isLonger Keeps the words that are chosen already.
 * @returns {boolean} False when no words of the pages are chosen, so that the key does something else.
 */
export function moveChoice(area, step, isLonger) {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed) return false;
  const words = wordsIn(area);
  const focus = indexAt(words, selection.focusNode, selection.focusOffset);
  const anchor = indexAt(words, selection.anchorNode, selection.anchorOffset);
  const [at, start] = [words[focus], words[anchor]];
  if (!at || !start) return false;
  const next =
    step === 'nextWord'
      ? focus + 1
      : step === 'previousWord'
        ? focus - 1
        : onOtherLine(words, focus, step === 'nextLine' ? 1 : -1);
  const word = words[next];
  // At the end of what is drawn the choice stays.
  if (!word) return true;
  if (isLonger) choose(start, word, next < anchor);
  else choose(word, word, false);
  reveal(area, word);
  return true;
}

/**
 * Finds the word above or below another one.
 *
 * @param {Word[]} words All words.
 * @param {number} from Index of the word.
 * @param {1 | -1} step 1 for the line below.
 * @returns {number} Its index, or -1 when there is no other line.
 */
function onOtherLine(words, from, step) {
  const start = words[from];
  if (!start) return -1;
  const first = placeOf(start);
  const middle = (first.left + first.right) / 2;
  /** @type {DOMRect | null} */
  let line = null;
  let best = -1;
  let distance = Infinity;
  for (let index = from + step; index >= 0 && index < words.length; index += step) {
    const place = placeOf(/** @type {Word} */ (words[index]));
    if (isBeside(place, first)) continue;
    // Only the nearest line counts.
    if (line && !isBeside(place, line)) break;
    line ??= place;
    const away = Math.max(place.left - middle, middle - place.right, 0);
    if (away >= distance) continue;
    best = index;
    distance = away;
  }
  return best;
}

/**
 * Tells if two places are on the same line.
 *
 * @param {DOMRect} a One place.
 * @param {DOMRect} b Another one.
 * @returns {boolean} True when they share most of their height.
 */
function isBeside(a, b) {
  const shared = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return shared > Math.min(a.height, b.height) / 2;
}
