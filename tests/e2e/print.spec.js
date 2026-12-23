/**
 * @file Printing: which pages, and what the printer gets. The print dialog of the system itself is
 * tested by hand.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { fadedIn } from './fade.js';
import { makePdf } from '../pdf-builder.js';
import { openApp, openFiles, pretendNative } from './native-mock.js';

const mixed = {
  name: 'Mixed.pdf',
  bytes: makePdf({
    pages: [
      { lines: ['Tall one'] },
      { lines: ['Wide'], size: [792, 612] },
      { lines: ['Tall two'] },
      { lines: ['Small'], size: [200, 300] },
    ],
  }),
};

test.beforeEach(async ({ page }) => {
  await pretendNative(page, { os: 'windows', arch: 'x86_64' });
  await page.addInitScript(() => {
    const target = /** @type {any} */ (window);
    target.printed = 0;
    target.print = () => target.printed++;
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  await openApp(page);
});

const printed = (/** @type {import('@playwright/test').Page} */ page) =>
  page.evaluate(() => /** @type {any} */ (window).printed);

test('prints all pages, each on paper of its own size', async ({ page, browserName }) => {
  await openFiles(page, mixed);
  await expect(page.getByText('Tall one')).toBeVisible();
  await page.getByRole('button', { name: 'Print…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Print' });
  await expect(dialog.getByRole('radio', { name: 'All 4 pages' })).toBeChecked();
  await fadedIn(dialog);
  const { violations } = await new AxeBuilder({ page }).include('[role=dialog]').analyze();
  expect(violations).toEqual([]);
  await dialog.getByRole('button', { name: 'Print 4 pages' }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => printed(page)).toBe(1);
  const pages = page.locator('#print-pages > div');
  await expect(pages).toHaveCount(4);
  await expect(pages.first()).toBeHidden();

  if (browserName === 'chromium') {
    const paper = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
    const sizes = [...paper.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)];
    expect(sizes.map(([, width, height]) => [width, height].map(Number).map(Math.round))).toEqual([
      [595, 842],
      [792, 612],
      [595, 842],
      [200, 300],
    ]);
  }

  // The pictures go away when the window is used again.
  await page.keyboard.press('Escape');
  await expect(pages).toHaveCount(0);
});

test('prints some pages, or the current one, with Ctrl+P', async ({ page }) => {
  await openFiles(page, mixed);
  await expect(page.getByText('Tall one')).toBeVisible();
  await page.keyboard.press('Control+p');
  const dialog = page.getByRole('dialog', { name: 'Print' });
  await dialog.getByText('Some pages').click();
  const field = dialog.getByRole('textbox', { name: 'Which pages' });
  await field.fill('2-9');
  await expect(dialog.getByText('Type pages from 1 to 4')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Print', exact: true })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await field.fill('1, 3-4');
  await dialog.getByRole('button', { name: 'Print 3 pages' }).click();
  await expect.poll(() => printed(page)).toBe(1);
  await expect(page.locator('#print-pages > div')).toHaveCount(3);

  await page.keyboard.press('Control+p');
  await dialog.getByText('Current page (1)').click();
  await dialog.getByRole('button', { name: 'Print 1 page' }).click();
  await expect.poll(() => printed(page)).toBe(2);
  await expect(page.locator('#print-pages > div')).toHaveCount(1);
});
