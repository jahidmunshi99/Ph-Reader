/**
 * @file Tests for recognized lines: which result is better, places on the page and plain text.
 */
import { describe, expect, it } from 'vitest';
import { chooseBetter, confidenceOf, placeLines, toPlainText } from './recognized-lines.js';

/**
 * Makes a line whose words are equally sure.
 *
 * @param {string} text Its words.
 * @param {number} confidence How sure.
 * @param {boolean} [isFirst] Whether a paragraph begins with it.
 * @returns {import('../native/recognition.js').Line} The line.
 */
function line(text, confidence, isFirst = false) {
  const words = text.split(' ').map((word) => ({ text: word, from: 0, to: 1, confidence }));
  return { start: [10, 20], end: [50, 20], height: 8, isFirst, words };
}

describe('confidenceOf', () => {
  it('counts long words more', () => {
    const lines = [line('aaaaaaaaa', 100), line('b', 0)];
    expect(confidenceOf(lines)).toBe(90);
  });

  it('knows nothing about an empty page', () => {
    expect(confidenceOf([])).toBeNull();
  });
});

describe('chooseBetter', () => {
  it('takes the surer one of two complete results', () => {
    const [weak, strong] = [[line('water report', 60)], [line('water report', 90)]];
    expect(chooseBetter(weak, strong)).toBe(strong);
    expect(chooseBetter(strong, weak)).toBe(strong);
  });

  it('does not take a sure one that lost lines', () => {
    const complete = [line('water report', 85), line('second line', 85)];
    expect(chooseBetter(complete, [line('water report', 99)])).toBe(complete);
  });
});

it('puts lines on a page that is turned', () => {
  // 2 pixels for each unit; right on the picture is up on the page.
  const [placed] = placeLines([line('a', 90)], (x, y) => [y / 2, x / 2]);
  expect(placed).toMatchObject({ start: [10, 5], end: [10, 25], height: 4 });
});

describe('toPlainText', () => {
  it('keeps lines, paragraphs and pages apart', () => {
    const first = [line('One two', 90, true), line('three', 90), line('Four', 90, true)];
    expect(toPlainText([first, [], [line('Five', 90, true)]])).toBe(
      'One two\nthree\n\nFour\n\n\nFive\n',
    );
  });

  it('is empty without text', () => {
    expect(toPlainText([[]])).toBe('');
  });
});
