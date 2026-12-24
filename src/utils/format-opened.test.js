/**
 * @file Tests of writing when a file was opened.
 */
import { expect, test } from 'vitest';
import { formatOpened } from './format-opened.js';

test('says the day the way people do', () => {
  const now = new Date(2026, 11, 23, 0, 30);
  const write = (/** @type {Date} */ opened) => formatOpened(opened, now, 'en-GB');
  expect(write(new Date(2026, 11, 23, 0, 12))).toBe('Today, 00:12');
  expect(write(new Date(2026, 11, 22, 23, 59))).toBe('Yesterday');
  expect(write(new Date(2026, 11, 14))).toBe('14 Dec');
  expect(write(new Date(2025, 11, 23))).toBe('23 Dec 2025');
});
