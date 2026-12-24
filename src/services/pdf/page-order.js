/**
 * @file Works out the new order when pages are moved, turned, added or removed. The pages have lasting
 * numbers, see `arranged.js`.
 */

/** @typedef {readonly import('../native/marks.js').Placed[]} Order */

/**
 * Moves pages by one place. Those that are at the end already stay, and the others close up to them.
 *
 * @param {Order} order The order.
 * @param {readonly number[]} pages Which pages.
 * @param {1 | -1} step 1 for down, -1 for up.
 * @returns {Order} The new order, or the same one when nothing can move.
 */
export function shiftPages(order, pages, step) {
  const chosen = new Set(pages);
  const list = step < 0 ? [...order] : order.toReversed();
  let hasMoved = false;
  for (const [index, item] of list.entries()) {
    const before = list[index - 1];
    if (!before || !chosen.has(item.page) || chosen.has(before.page)) continue;
    [list[index - 1], list[index]] = [item, before];
    hasMoved = true;
  }
  if (!hasMoved) return order;
  return step < 0 ? list : list.reverse();
}

/**
 * Puts pages together in another place.
 *
 * @param {Order} order The order.
 * @param {readonly number[]} pages Which pages.
 * @param {number} index Before which place, from 0; the number of pages for the end.
 * @returns {Order} The new order, or the same one when they are there already.
 */
export function placePages(order, pages, index) {
  const chosen = new Set(pages);
  const isChosen = (/** @type {Order[number]} */ { page }) => chosen.has(page);
  const isOther = (/** @type {Order[number]} */ item) => !isChosen(item);
  const after = [
    ...order.slice(0, index).filter(isOther),
    ...order.filter(isChosen),
    ...order.slice(index).filter(isOther),
  ];
  return after.every((item, at) => item === order[at]) ? order : after;
}

/**
 * Turns pages.
 *
 * @param {Order} order The order.
 * @param {readonly number[]} pages Which pages.
 * @param {1 | -1} step A quarter to the right, or to the left.
 * @returns {Order} The new order.
 */
export function turnPages(order, pages, step) {
  return order.map((item) =>
    pages.includes(item.page) ? { ...item, turns: (item.turns + step + 4) % 4 } : item,
  );
}

/**
 * Takes pages away and puts others in a place.
 *
 * @param {Order} order The order.
 * @param {readonly number[]} removed The pages that go.
 * @param {number} index Before which place the new ones come, from 0.
 * @param {readonly number[]} added The new pages.
 * @returns {Order} The new order.
 */
export function exchangePages(order, removed, index, added) {
  const isLeft = (/** @type {Order[number]} */ { page }) => !removed.includes(page);
  return [
    ...order.slice(0, index).filter(isLeft),
    ...added.map((page) => ({ page, turns: 0 })),
    ...order.slice(index).filter(isLeft),
  ];
}
