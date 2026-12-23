/**
 * @file Tests for reading a choice of pages.
 */
import { expect, test } from 'vitest';
import { readPageRanges } from './page-ranges.js';

test('reads pages and ranges, each page once and in order', () => {
  expect(readPageRanges('8, 1-3, 2', 10)).toEqual([1, 2, 3, 8]);
  expect(readPageRanges(' 4 – 5 ;', 5)).toEqual([4, 5]);
});

test.each(['', ',', '0', '11', '3-2', '1-11', '1-99999999999', 'two', '1-2-3', '-4', '1.5'])(
  'refuses "%s"',
  (text) => expect(readPageRanges(text, 10)).toBeNull(),
);
