/**
 * @file Export and conversion without a browser: names, density of pictures, plain text, and where
 * things are on new pages.
 */
import { describe, expect, it } from 'vitest';
import { checksum, withDensity } from './density.js';
import { nameFor, stemOf } from './names.js';
import { placePicture, placeWords, readWords } from './new-pages.js';
import { joinPages, writePage } from './plain-text.js';

const bytes = (/** @type {string} */ text) =>
  Uint8Array.from(text, (letter) => letter.charCodeAt(0));

describe('names', () => {
  it('always have the page in them', () => {
    expect(nameFor('Report-{page}', 4, 48)).toBe('Report-004');
    expect(nameFor(' Page {page} of {page} ', 4, 12345)).toBe('Page 00004 of 00004');
    expect(nameFor('Report', 4, 48)).toBe('Report-004');
  });

  it('lose only their ending', () => {
    expect(stemOf('Report 1.2.pdf')).toBe('Report 1.2');
    expect(stemOf('.txt')).toBe('.txt');
    expect(stemOf('Report')).toBe('Report');
  });
});

describe('density', () => {
  it('is a part of a PNG file after its size', () => {
    expect(checksum(bytes('123456789'))).toBe(0xcbf43926);
    const file = new Uint8Array(40).fill(7);
    file.set(bytes('\x89PNG\r\n\x1a\n'));
    const result = withDensity(file, 300);
    expect(result).toHaveLength(61);
    expect(String.fromCharCode(...result.subarray(37, 41))).toBe('pHYs');
    expect(new DataView(result.buffer).getUint32(41)).toBe(11811);
    expect(result.subarray(54)).toEqual(file.subarray(33));
  });

  it('is written into a JPEG file, and others stay as they are', () => {
    const file = new Uint8Array(30);
    file.set([...bytes('\xff\xd8\xff\xe0\0\x10JFIF\0\x01\x01'), 0, 0, 1, 0, 1]);
    const result = withDensity(file, 150);
    expect([...result.subarray(13, 18)]).toEqual([1, 0, 150, 0, 150]);
    const other = bytes('\xff\xd8\xff\xe1 something longer');
    expect(withDensity(other, 150)).toBe(other);
  });
});

describe('plain text', () => {
  const item = (/** @type {string} */ str, /** @type {number} */ y, hasEOL = true) => ({
    str,
    hasEOL,
    height: 10,
    transform: [10, 0, 0, 10, 50, y],
  });

  it('keeps lines and puts an empty one between paragraphs', () => {
    const items = [
      item('One ', 700, false),
      item('line ', 700),
      item('Second', 688),
      item('Third', 660),
    ];
    expect(writePage(items)).toBe('One line\nSecond\n\nThird');
    expect(writePage([item(' ', 700), item('', 0)])).toBe('');
  });

  it('can say where a page begins', () => {
    const pages = [
      { page: 1, text: 'a' },
      { page: 2, text: '' },
      { page: 3, text: 'c' },
    ];
    expect(joinPages(pages, null)).toBe('a\n\nc\n');
    expect(joinPages(pages, (page) => `[${page}]`)).toBe('[1]\n\na\n\n[3]\n\nc\n');
    expect(joinPages([], null)).toBe('');
  });
});

describe('new pages', () => {
  it('take the shape of a picture or turn with it', () => {
    const wide = { width: 4000, height: 2000 };
    const own = placePicture(wide, 'picture', 'none');
    expect(own.page).toEqual({ width: 842, height: 421 });
    expect(own.rect).toEqual([0, 0, 842, 421]);
    const small = placePicture({ width: 100, height: 40 }, 'picture', 'none');
    expect(small.page).toEqual({ width: 75, height: 30 });
    const { page, rect } = placePicture(wide, 'a4', 'narrow');
    expect(page.width).toBeGreaterThan(page.height);
    expect(rect[0]).toBeCloseTo(28.35);
    expect(rect[1] + rect[3]).toBeCloseTo(page.height);
  });

  it('read text files of several kinds', () => {
    expect(readWords(new TextEncoder().encode('\ufeffনদী\r\na\tb'))).toBe('নদী\na   b');
    expect(readWords(bytes('caf\xe9 \x80'))).toBe('café €');
    expect(readWords(bytes('\xff\xfea\0b\0'))).toBe('ab');
    expect(readWords(bytes('\xfe\xff\0a\0b'))).toBe('ab');
    expect(readWords(bytes('abcd\te\x07\tf\n\tg'))).toBe('abcd    e   f\n    g');
  });

  it('are filled with words', () => {
    const look = /** @type {const} */ ({ paper: 'a4', font: 'mono', size: 10 });
    const widthOf = (/** @type {string} */ words) => words.length * 6;
    const text = Array.from({ length: 70 }, (_, index) => `line ${index}`).join('\n');
    const pages = placeWords(`${text}\n\n\fnew page\n\f`, look, widthOf);
    expect(pages).toHaveLength(3);
    expect(pages.map(({ object }) => object.page)).toEqual([1, 2, 3]);
    expect(pages[0]?.object.lines).toHaveLength(60);
    expect(pages[1]?.object.lines?.at(-1)).toBe('line 69');
    expect(pages[2]?.object.lines).toEqual(['new page']);
    expect(placeWords('', look, widthOf)).toHaveLength(1);
  });
});
