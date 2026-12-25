/**
 * @file Tests of naming the size of a page.
 */
import { expect, test } from 'vitest';
import { nameSize } from './page-size.js';

test('names the usual papers', () => {
  expect(nameSize(595, 842)).toEqual({ paper: 'A4', isWide: false, width: 210, height: 297 });
  expect(nameSize(792, 612)).toEqual({ paper: 'Letter', isWide: true, width: 279, height: 216 });
  expect(nameSize(300, 300)).toEqual({ paper: null, isWide: false, width: 106, height: 106 });
});
