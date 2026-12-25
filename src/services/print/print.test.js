/**
 * @file Tests of the arithmetic of printing: where pages lie, which paper it is, and copies.
 */
import { describe, expect, it } from 'vitest';
import { dividePages, layOut } from './layout.js';
import { paperLabel, paperOfSize, usualPaper, USUAL_PAPERS } from './papers.js';
import { roundsOf } from './send.js';

const A4 = { width: 595, height: 842 };
const none = { left: 0, top: 0, right: 0, bottom: 0 };
const usual = {
  paper: A4,
  margins: none,
  direction: /** @type {const} */ ('auto'),
  perSheet: 1,
  scale: null,
};
const wide = { width: 842, height: 595 };

describe('pages on paper', () => {
  it('divides them, with a last side that is not full', () => {
    expect(dividePages([3, 4, 5, 9, 12], 2)).toEqual([[3, 4], [5, 9], [12]]);
    expect(dividePages([], 4)).toEqual([]);
  });

  it('turns the paper as the page is, or as it is told', () => {
    expect(layOut([A4], usual)).toMatchObject({ ...A4, isTurned: false });
    expect(layOut([wide], usual)).toMatchObject({ ...wide, isTurned: true });
    expect(layOut([wide], { ...usual, direction: 'portrait' })).toMatchObject({
      ...A4,
      isTurned: false,
    });
    expect(layOut([A4], { ...usual, direction: 'landscape' })).toMatchObject({
      ...wide,
      isTurned: true,
    });
  });

  it('knows paper that is wide by itself, such as envelopes', () => {
    const paper = { width: 624, height: 312 };
    expect(layOut([wide], { ...usual, paper })).toMatchObject({ ...paper, isTurned: false });
    expect(layOut([A4], { ...usual, paper })).toMatchObject({
      width: 312,
      height: 624,
      isTurned: true,
    });
  });

  it('fits a page between the margins, in the middle', () => {
    const margins = { left: 10, top: 20, right: 30, bottom: 40 };
    const [place] = layOut([{ width: 100, height: 100 }], {
      ...usual,
      margins,
      direction: 'portrait',
    }).places;
    // 595 - 10 - 30 wide, and the rest of the height is shared.
    expect(place).toEqual({ x: 10, y: 20 + (782 - 555) / 2, width: 555, height: 555 });
  });

  it('counts the larger margin on both sides of turned paper', () => {
    const margins = { left: 10, top: 20, right: 30, bottom: 40 };
    expect(layOut([wide], { ...usual, margins }).margins).toEqual({
      left: 40,
      right: 40,
      top: 30,
      bottom: 30,
    });
  });

  it('keeps the real size in the middle of the paper, also when it is larger', () => {
    const margins = { left: 10, top: 20, right: 30, bottom: 40 };
    const page = { width: 200, height: 300 };
    expect(layOut([page], { ...usual, margins, scale: 1 }).places).toEqual([
      { x: 197.5, y: 271, width: 200, height: 300 },
    ]);
    expect(layOut([A4], { ...usual, scale: 2 }).places).toEqual([
      { x: -297.5, y: -421, width: 1190, height: 1684 },
    ]);
  });

  it('puts two upright pages beside each other on turned paper', () => {
    const layout = layOut([A4, A4], { ...usual, perSheet: 2 });
    expect(layout.isTurned).toBe(true);
    const [left, right] = layout.places;
    expect(left?.y).toBe(right?.y);
    expect((left?.x ?? 0) + (left?.width ?? 0)).toBeLessThan(right?.x ?? 0);
  });

  it('puts four pages row after row, and never one over another', () => {
    for (const perSheet of [4, 6, 9, 16]) {
      const pages = Array.from({ length: perSheet }, () => A4);
      const { places, width, height } = layOut(pages, { ...usual, perSheet });
      expect(places).toHaveLength(perSheet);
      for (const [index, a] of places.entries()) {
        expect(a.x).toBeGreaterThanOrEqual(0);
        expect(a.y).toBeGreaterThanOrEqual(0);
        expect(a.x + a.width).toBeLessThanOrEqual(width + 0.001);
        expect(a.y + a.height).toBeLessThanOrEqual(height + 0.001);
        for (const b of places.slice(index + 1)) {
          const isApart =
            a.x + a.width <= b.x ||
            b.x + b.width <= a.x ||
            a.y + a.height <= b.y ||
            b.y + b.height <= a.y;
          expect(isApart).toBe(true);
        }
      }
    }
    const [first, second, third] = layOut([A4, A4, A4], { ...usual, perSheet: 4 }).places;
    expect(second?.x).toBeGreaterThan(first?.x ?? 0);
    expect(third?.y).toBeGreaterThan(first?.y ?? 0);
  });
});

describe('paper', () => {
  it('guesses the usual one from the country', () => {
    expect(usualPaper('en-US')).toBe('Letter');
    expect(usualPaper('bn-BD')).toBe('A4');
    expect(usualPaper('en')).toBe('A4');
  });

  it('is found by its size and says it', () => {
    expect(paperOfSize({ width: 595.3, height: 841.9 })?.id).toBe('A4');
    expect(paperOfSize({ width: 500, height: 500 })).toBeUndefined();
    expect(USUAL_PAPERS.map(paperLabel)).toContain('A4 · 210 × 297 mm');
    expect(USUAL_PAPERS.map(paperLabel)).toContain('Letter · 216 × 279 mm');
    expect(paperLabel({ ...A4, name: 'A4 210 x 297 mm' })).toBe('A4 210 x 297 mm');
  });
});

it('sends the pages once for each copy when the printer cannot make copies', () => {
  expect(roundsOf(1, 1)).toBe(1);
  expect(roundsOf(3, 99)).toBe(1);
  expect(roundsOf(3, 1)).toBe(3);
});
