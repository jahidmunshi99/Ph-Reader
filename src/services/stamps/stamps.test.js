/**
 * @file Tests of the settings of headers, page numbers and watermarks, and of where they stand.
 */
import { describe, expect, it } from 'vitest';
import { fill, foreignIn, frameOf, fromPage, isEmpty, numberOf, partsOn, roman, upright } from './layout.js'; // prettier-ignore
import { firstStamp, readStamp, writeStamp } from './settings.js';

/**
 * @typedef {import('./layout.js').Space} Space
 * @typedef {import('./settings.js').Header} Header
 * @typedef {import('./settings.js').Numbers} Numbers
 * @typedef {import('./settings.js').Watermark} Watermark
 */

const about = { date: '24 December 2026', file: 'Report' };
const header = /** @type {Header} */ (firstStamp('header', about));
const numbers = /** @type {Numbers} */ (firstStamp('numbers', about));
const watermark = /** @type {Watermark} */ (firstStamp('watermark', about));

/**
 * Makes a page whose shown part begins at 10, 20.
 *
 * @param {Partial<Space>} [more] What is different.
 * @returns {Space} The page.
 */
const space = (more) => ({ page: 1, position: 1, box: [10, 20, 610, 820], turns: 0, ...more });

/**
 * Finds the middle of a watermark on its page.
 *
 * @param {Space} on The page.
 * @returns {number[]} The point in the units of the page, rounded.
 */
function middleOf(on) {
  const [part] = partsOn(watermark, on, 1);
  const { width, height } = frameOf(watermark, on);
  const [a, b, c, d, e, f] = part?.matrix ?? [0, 0, 0, 0, 0, 0];
  const size = height / 0.72;
  const [x, y] = [width / 2 / size, height / 2 / size];
  return [a * x + c * y + e, b * x + d * y + f].map(Math.round);
}

describe('the places', () => {
  it('puts lines at the edges that the person sees, on turned pages too', () => {
    const slots = ['Left', '', '', '', '', 'Right'];
    const [first, last] = partsOn({ ...header, slots }, space(), 1);
    expect(first).toMatchObject({ text: 'Left', matrix: [9, 0, 0, 9, 52.5, expect.any(Number)] });
    expect(first?.matrix[5]).toBeCloseTo(820 - 28.3 - 9 * 0.72);
    expect(last?.matrix[5]).toBeCloseTo(48.3);
    expect(last?.matrix[4]).toBeGreaterThan(500);

    // Turned to the right, the upper left corner that the person sees is the lower left one.
    const [turned] = partsOn({ ...header, slots }, space({ turns: 1 }), 1);
    expect(turned?.matrix.slice(0, 4)).toEqual([0, 9, -9, 0]);
    expect(turned?.matrix[4]).toBeCloseTo(10 + 28.3 + 9 * 0.72);
    expect(turned?.matrix[5]).toBeCloseTo(20 + 42.5);
  });

  it('keeps the middle of a watermark in the middle', () => {
    for (const turns of [0, 1, 2, 3]) expect(middleOf(space({ turns }))).toEqual([310, 420]);
  });

  it('finds the way back from a point of the page', () => {
    for (const turns of [0, 1, 2, 3]) {
      const [a, b, c, d, e, f] = upright(space({ turns })).matrix;
      const point = fromPage(space({ turns }), [a * 30 + c * 50 + e, b * 30 + d * 50 + f]);
      expect(point).toEqual([30, 50]);
    }
  });

  it('leaves out pages', () => {
    const texts = (/** @type {Partial<Numbers>} */ more) =>
      [1, 2, 3].flatMap((page) =>
        partsOn({ ...numbers, ...more }, space({ page, position: page }), 3).map(
          ({ text }) => text,
        ),
      );
    expect(texts({})).toEqual(['1 of 3', '2 of 3', '3 of 3']);
    expect(texts({ skipsFirst: true })).toEqual(['2 of 3', '3 of 3']);
    expect(texts({ pages: [1, 3] })).toEqual(['1 of 3', '3 of 3']);
  });
});

describe('the words', () => {
  it('writes numbers in every way', () => {
    const write = (/** @type {Numbers['format']} */ format) => numberOf({ format, start: 3 }, 2, 5);
    expect(write('plain')).toBe('4');
    expect(write('ofTotal')).toBe('4 of 7');
    expect(write('word')).toBe('Page 4');
    expect(write('wordOfTotal')).toBe('Page 4 of 7');
    expect(write('roman')).toBe('iv');
    expect([1, 9, 40, 1994, 0, 4000].map(roman)).toEqual(['i', 'ix', 'xl', 'mcmxciv', '0', '4000']);
  });

  it('fills in what a header names, and nothing else', () => {
    expect(fill('{file} {page}/{pages}, {date} {other}', about, 2, 9)).toBe(
      'Report 2/9, 24 December 2026 {other}',
    );
    // A file name with braces is only a name.
    expect(fill('{file}', { ...about, file: '{page}' }, 2, 9)).toBe('{page}');
  });

  it('knows what cannot be written, and what is empty', () => {
    expect(isEmpty(header)).toBe(true);
    expect(isEmpty({ ...header, slots: ['', ' a', '', '', '', ''] })).toBe(false);
    expect(isEmpty({ ...watermark, text: ' ' })).toBe(true);
    expect(isEmpty({ ...watermark, source: 'picture' })).toBe(true);
    expect(foreignIn({ ...watermark, text: 'Büro' })).toBeNull();
    expect(foreignIn({ ...watermark, text: 'বাংলা' })).toBe('ব');
    expect(foreignIn({ ...header, slots: ['{file}', '', '', '', '', ''], file: '中' })).toBe('中');
  });
});

describe('the settings in the file', () => {
  it('come back with the pages where they are then', () => {
    const text = writeStamp({ ...numbers, pages: [2, 9, 4] }, new Map([[2, 5], [4, 1]])); // prettier-ignore
    expect(readStamp('numbers', text)).toEqual({ ...numbers, pages: [5, 1] });
  });

  it('are not trusted', () => {
    expect(readStamp('numbers', 'no JSON')).toBeNull();
    expect(readStamp('numbers', JSON.stringify(header))).toBeNull();
    expect(readStamp('numbers', JSON.stringify({ ...numbers, size: 1e9 }))).toBeNull();
    const text = JSON.stringify({ ...watermark, source: 'picture', image: '../../secret' });
    expect(readStamp('watermark', text)).toMatchObject({ source: 'picture', image: null });
  });
});
