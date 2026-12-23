/**
 * @file What the tests do with the mouse on a page.
 */
import { expect } from '@playwright/test';

/** @typedef {import('@playwright/test').Page} Page */

/**
 * Drags the mouse.
 *
 * @param {Page} page The page.
 * @param {[number, number]} from Where it is pressed.
 * @param {[number, number]} to Where it is let go.
 */
export async function drag(page, from, to) {
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 4 });
  await page.mouse.move(...to, { steps: 4 });
  await page.mouse.up();
}

/**
 * Finds where words are, when the pages have their size. Opening the comments makes them smaller,
 * and PDF.js then writes the lines again.
 *
 * @param {import('@playwright/test').Locator} words The words.
 * @returns {Promise<{ x: number, y: number, width: number, height: number }>} Its place.
 */
export async function settledBox(words) {
  /** @type {{ x: number, y: number, width: number, height: number } | null} */
  let box = null;
  await expect(async () => {
    const before = await words.boundingBox({ timeout: 1000 });
    await words.page().waitForTimeout(150);
    box = await words.boundingBox({ timeout: 1000 });
    expect(box).not.toBeNull();
    expect(box).toEqual(before);
  }).toPass();
  return box ?? { x: 0, y: 0, width: 0, height: 0 };
}
