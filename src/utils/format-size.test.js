/**
 * @file Sizes of files in words.
 */
import { expect, it } from 'vitest';
import { formatSize } from './format-size.js';

it('writes sizes for people', () => {
  expect(formatSize(4_240_000, 'en')).toBe('4.2 MB');
  expect(formatSize(120_000, 'en')).toBe('0.1 MB');
  expect(formatSize(85_100, 'en')).toBe('85 kB');
  expect(formatSize(6093, 'en')).toBe('6.1 kB');
  expect(formatSize(9960, 'en')).toBe('10 kB');
  expect(formatSize(12, 'en')).toBe('0.1 kB');
  expect(formatSize(0, 'en')).toBe('0 kB');
});
