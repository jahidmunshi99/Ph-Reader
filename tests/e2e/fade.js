/**
 * @file Waits for a part of the window that fades in. While it does, its colours are paler than
 * designed, and a check of the contrast would report them.
 */
import { expect } from '@playwright/test';

/**
 * Waits until an element and everything around it is fully opaque.
 *
 * @param {import('@playwright/test').Locator} part The element, for example a dialog.
 */
export async function fadedIn(part) {
  await expect
    .poll(() =>
      part.evaluate((element) => {
        let opacity = 1;
        for (let at = /** @type {Element | null} */ (element); at; at = at.parentElement) {
          opacity = Math.min(opacity, Number(getComputedStyle(at).opacity));
        }
        return opacity;
      }),
    )
    .toBe(1);
}
