/**
 * @file Tests of what cropping cuts off.
 */
import { expect, it } from 'vitest';
import { boxOf, isSameBox, marginsOf } from './cropping.js';

/** @type {import('../native/marks.js').Mark['rect']} */
const whole = [10, 20, 610, 820];
const margins = { top: 1, right: 2, bottom: 3, left: 4 };

it('cuts off the edges that the person sees', () => {
  expect(boxOf(whole, 0, margins)).toEqual([14, 23, 608, 819]);
  // Turned to the right, the left edge of the file is at the top.
  expect(boxOf(whole, 1, margins)).toEqual([11, 24, 607, 818]);
  expect(boxOf(whole, 2, margins)).toEqual([12, 21, 606, 817]);
  expect(boxOf(whole, 3, margins)).toEqual([13, 22, 609, 816]);
});

it('finds the margins again', () => {
  for (const turns of [0, 1, 2, 3]) {
    expect(marginsOf(whole, turns, boxOf(whole, turns, margins) ?? whole)).toEqual(margins);
  }
});

it('leaves at least a small part', () => {
  expect(boxOf(whole, 0, { ...margins, left: 590 })).toBeNull();
  expect(boxOf(whole, 0, { ...margins, top: 790 })).toBeNull();
});

it('does not see a difference in rounded numbers', () => {
  expect(isSameBox(whole, [10.01, 20, 610, 819.99])).toBe(true);
  expect(isSameBox(whole, [10, 20, 610, 819])).toBe(false);
});
