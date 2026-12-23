/**
 * @file Marks what a search found on the pages that are drawn.
 */

/** @typedef {import('./text-search.js').Match} Match */

/**
 * Keeps the marks in step with the pages.
 *
 * @param {object} options
 * @param {HTMLElement} options.container The scrolling element.
 * @param {{ on: (name: string, listener: (event: any) => void) => void }} options.eventBus Tells when
 *   the text of a page is there.
 * @param {(page: number) => void} options.showPage Goes to a page.
 * @returns {(matches: Match[], current: Match | null) => void} Shows other marks and goes to the
 *   current one when it changed.
 */
export function createHighlights({ container, eventBus, showPage }) {
  /** @type {Map<number, Match[]>} */
  let byPage = new Map();
  /** @type {Match | null} */
  let current = null;
  let mustScroll = false;

  const draw = (/** @type {number} */ number) => {
    const page = container.querySelector(`.page[data-page-number="${number}"]`);
    page?.querySelector('.search-marks')?.remove();
    const matches = byPage.get(number);
    const words = page?.querySelectorAll('.textLayer span[role="presentation"]');
    if (!page || !matches || !words?.length) return;
    const layer = document.createElement('div');
    layer.className = 'search-marks';
    const box = page.getBoundingClientRect();
    /** @type {Element | null} */
    let target = null;
    for (const match of matches) {
      for (const rect of placesOf(match, words)) {
        const mark = document.createElement('span');
        mark.style.left = `${((rect.left - box.left) / box.width) * 100}%`;
        mark.style.top = `${((rect.top - box.top) / box.height) * 100}%`;
        mark.style.width = `${(rect.width / box.width) * 100}%`;
        mark.style.height = `${(rect.height / box.height) * 100}%`;
        if (match === current) {
          mark.className = 'current';
          target ??= mark;
        }
        layer.append(mark);
      }
    }
    page.append(layer);
    if (mustScroll && target) {
      mustScroll = false;
      target.scrollIntoView({ block: 'center', inline: 'nearest' });
    }
  };
  for (const name of ['textlayerrendered', 'pagerendered']) {
    eventBus.on(name, ({ pageNumber }) => draw(pageNumber));
  }

  return (matches, next) => {
    const before = byPage;
    byPage = Map.groupBy(matches, ({ page }) => page);
    if (next && next !== current) mustScroll = true;
    current = next;
    for (const page of new Set([...before.keys(), ...byPage.keys()])) draw(page);
    // Its page is not drawn yet; the rest follows when it is.
    if (mustScroll && next) showPage(next.page);
  };
}

/**
 * Finds where the words of a match are on the screen.
 *
 * @param {Match} match The match.
 * @param {NodeListOf<Element>} words The pieces of text of its page.
 * @returns {DOMRect[]} One place for each piece it goes through.
 */
function placesOf({ from, to }, words) {
  /** @type {DOMRect[]} */
  const places = [];
  for (let item = from.item; item <= to.item; item++) {
    const text = words[item]?.firstChild;
    if (!(text instanceof Text)) continue;
    const range = document.createRange();
    range.setStart(text, item === from.item ? Math.min(from.offset, text.length) : 0);
    range.setEnd(text, item === to.item ? Math.min(to.offset + 1, text.length) : text.length);
    const place = range.getBoundingClientRect();
    if (place.width > 0 && place.height > 0) places.push(place);
  }
  return places;
}
