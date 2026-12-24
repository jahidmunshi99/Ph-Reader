/**
 * @file Tests of drawn signatures.
 */
import { expect, test } from 'vitest';
import { pathOf, toBase64 } from './drawn-signature.js';

test('writes lines as paths', () => {
  expect(pathOf([])).toBe('');
  expect(pathOf([[1, 2]])).toBe('M1 2h.01');
  const points = /** @type {[number, number][]} */ ([
    [0, 0],
    [10, 0],
    [20, 10],
  ]);
  expect(pathOf(points)).toBe('M0 0Q10 0 15 5L20 10');
});

test('writes long data as Base64', () => {
  const bytes = Uint8Array.from({ length: 20_000 }, (_, index) => index % 256);
  const back = Uint8Array.from(atob(toBase64(bytes)), (letter) => letter.charCodeAt(0));
  expect(back).toEqual(bytes);
});
