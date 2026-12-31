/**
 * @file Words of a page are found as lines, and new ones are written with the letters of the file.
 */
import { describe, expect, it } from 'vitest';
import { findRuns, gapOf, isJoined, ownWords } from './old-words.js';

/**
 * Makes a piece of text as PDF.js gives it.
 *
 * @param {string} str The words.
 * @param {number} x Where they begin.
 * @param {number} y Where they stand.
 * @param {object} [more] What is different.
 * @returns {Parameters<typeof findRuns>[0][number]} The piece.
 */
const item = (str, x, y, more = {}) => ({
  str,
  transform: [10, 0, 0, 10, x, y],
  width: str.length * 5,
  fontName: 'f1',
  ...more,
});

describe('findRuns', () => {
  it('joins pieces of a line that look the same', () => {
    const runs = findRuns(
      [
        item('Invoice', 20, 100),
        item(' ', 55, 100, { width: 3 }),
        item('No', 58, 100),
        item('. 12', 68, 100),
        item('Total', 200, 100),
        item('bold', 226, 100, { fontName: 'f2' }),
        item('Next', 20, 88),
      ],
      0,
    );
    expect(runs.map(({ text }) => text)).toEqual(['Invoice No. 12', 'Total', 'bold', 'Next']);
    expect(runs[0]).toMatchObject({ size: 10, width: 68, start: [20, 100] });
    expect(runs[0]?.area).toEqual([20, 101, 88, 104]);
    // Letters that hang down need more space.
    expect(runs[0]?.space[1]).toBeCloseTo(99.6);
    expect(findRuns([item('page', 0, 0)], 0)[0]?.space[1]).toBeCloseTo(-2.6);
  });

  it('finds only words that stand upright for the person', () => {
    const upwards = item('Side', 100, 20, { transform: [0, 10, -10, 0, 100, 20] });
    const both = [item('Line', 20, 100), upwards];
    expect(findRuns(both, 0).map(({ text }) => text)).toEqual(['Line']);
    const [run] = findRuns(both, 1);
    expect(run).toMatchObject({ text: 'Side', start: [100, 20] });
    expect(run?.area).toEqual([96, 20, 99, 40]);
  });
});

describe('ownWords', () => {
  const known = new Map(
    /** @type {[string, { code: number, sign: string, width: number }][]} */ ([
      ['o', { code: 1, sign: 'o', width: 500 }],
      ['f', { code: 2, sign: 'f', width: 300 }],
      ['fi', { code: 3, sign: '\ue003', width: 550 }],
      ['n', { code: 4, sign: 'n', width: 500 }],
    ]),
  );
  const letters = { family: 'f1', known, gap: 250 };

  it('gives the numbers of letters and free space for spaces', () => {
    expect(ownWords(letters, 'fin on\nof')).toEqual({
      lines: [
        [3, 4, -250, 1, 4],
        [1, 2],
      ],
      width: 2.3,
    });
    expect(ownWords(letters, '')).toEqual({ lines: [[]], width: 0 });
  });

  it('names the first letter that the font does not have', () => {
    expect(ownWords(letters, 'on 😀x')).toBe('😀');
  });

  it('keeps the spaces between words as wide as they were', () => {
    // Four letters of 500 and a space of 400.
    expect(gapOf(known, { text: 'on on', size: 10, width: 24 })).toBe(400);
    const withSpace = new Map([...known, [' ', { code: 32, sign: ' ', width: 250 }]]);
    expect(gapOf(withSpace, { text: 'on on', size: 10, width: 24 })).toBe(150);
    expect(gapOf(withSpace, { text: 'on', size: 10, width: 10 })).toBe(0);
    expect(gapOf(known, { text: 'on', size: 10, width: 10 })).toBe(250);
    expect(ownWords({ ...letters, known: withSpace, gap: 150 }, 'o o')).toMatchObject({
      lines: [[1, 32, -150, 1]],
    });
  });
});

it('knows scripts whose letters stand together', () => {
  expect(isJoined('বাংলা')).toBe(true);
  expect(isJoined('سلام')).toBe(true);
  expect(isJoined('Größe Привет')).toBe(false);
});
