/**
 * @file Tests for reading a choice of pages.
 */
import { expect, test } from 'vitest';
import { divideAt, readPageParts, readPageRanges, writePageRanges } from './page-ranges.js';

test('reads pages and ranges, each page once and in order', () => {
  expect(readPageRanges('8, 1-3, 2', 10)).toEqual([1, 2, 3, 8]);
  expect(readPageRanges(' 4 – 5 ;', 5)).toEqual([4, 5]);
});

test.each(['', ',', '0', '11', '3-2', '1-11', '1-99999999999', 'two', '1-2-3', '-4', '1.5'])(
  'refuses "%s"',
  (text) => expect(readPageRanges(text, 10)).toBeNull(),
);

test('reads one part for each range', () => {
  expect(readPageParts('1–2, 4, 3-end', 5)).toEqual([[1, 2], [4], [3, 4, 5]]);
  expect(readPageParts('1-2, x', 5)).toBeNull();
  expect(readPageParts(' , ', 5)).toBeNull();
});

test('writes pages the short way', () => {
  expect(writePageRanges([1, 2, 3, 5, 7, 8])).toBe('1–3, 5, 7–8');
});

test('divides before pages', () => {
  expect(divideAt([4, 2, 4], 5)).toEqual([[1], [2, 3], [4, 5]]);
  expect(divideAt([], 2)).toEqual([[1, 2]]);
});
