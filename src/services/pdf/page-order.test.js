/**
 * @file The order of pages after every kind of change.
 */
import { expect, it } from 'vitest';
import { exchangePages, placePages, shiftPages, turnPages } from './page-order.js';

const order = [1, 2, 3, 4, 5].map((page) => ({ page, turns: 0 }));
const pagesOf = (/** @type {import('./page-order.js').Order} */ after) =>
  after.map(({ page }) => page);

it('moves pages by one place', () => {
  expect(pagesOf(shiftPages(order, [3, 4], -1))).toEqual([1, 3, 4, 2, 5]);
  expect(pagesOf(shiftPages(order, [3, 4], 1))).toEqual([1, 2, 5, 3, 4]);
  expect(pagesOf(shiftPages(order, [1, 3], -1))).toEqual([1, 3, 2, 4, 5]);
  expect(pagesOf(shiftPages(order, [2, 5], 1))).toEqual([1, 3, 2, 4, 5]);
  expect(shiftPages(order, [1, 2], -1)).toBe(order);
  expect(shiftPages(order, [4, 5], 1)).toBe(order);
});

it('puts pages in another place', () => {
  expect(pagesOf(placePages(order, [2, 5], 0))).toEqual([2, 5, 1, 3, 4]);
  expect(pagesOf(placePages(order, [1, 2], 4))).toEqual([3, 4, 1, 2, 5]);
  expect(pagesOf(placePages(order, [1, 4], 5))).toEqual([2, 3, 5, 1, 4]);
  expect(placePages(order, [2, 3], 1)).toBe(order);
  expect(placePages(order, [2, 3], 3)).toBe(order);
});

it('turns pages around again', () => {
  const once = turnPages(order, [2], -1);
  expect(once[1]).toEqual({ page: 2, turns: 3 });
  expect(turnPages(once, [2, 3], 1).map(({ turns }) => turns)).toEqual([0, 0, 1, 0, 0]);
});

it('adds, removes and replaces pages', () => {
  expect(pagesOf(exchangePages(order, [], 2, [6, 7]))).toEqual([1, 2, 6, 7, 3, 4, 5]);
  expect(pagesOf(exchangePages(order, [2, 4], 0, []))).toEqual([1, 3, 5]);
  expect(pagesOf(exchangePages(order, [2, 4], 1, [6]))).toEqual([1, 6, 3, 5]);
});
