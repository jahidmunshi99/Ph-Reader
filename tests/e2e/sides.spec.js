/**
 * @file The two sides of a document: the navigator on the left and the list of tools on the right.
 * Both can be hidden. Every workspace has one toolbar.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { numberedPdf } from '../pdf-builder.js';
import { openApp, openFiles, pretendNative } from './native-mock.js';

/** @typedef {import('@playwright/test').Page} Page */

const report = { name: 'Report.pdf', bytes: numberedPdf(12) };

const list = (/** @type {Page} */ page) =>
  page.getByRole('navigation', { name: 'Tools for this document' });
const strip = (/** @type {Page} */ page) =>
  page.getByRole('toolbar', { name: 'Navigator and attachments' });
const navigator = (/** @type {Page} */ page) =>
  page.getByRole('complementary', { name: 'Navigator' });
const pages = (/** @type {Page} */ page) => page.getByRole('region', { name: /^Pages of/ });
const width = async (/** @type {import('@playwright/test').Locator} */ part) =>
  (await part.boundingBox())?.width ?? 0;

/**
 * Opens the app with a file.
 *
 * @param {Page} page The page.
 * @param {number} size Width of the window.
 */
async function openReport(page, size) {
  await pretendNative(page, { os: 'windows', arch: 'x86_64' });
  await page.setViewportSize({ width: size, height: 800 });
  await openApp(page);
  await openFiles(page, report);
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
}

test('both sides are hidden and shown with the mouse and the keys', async ({ page }) => {
  await openReport(page, 1440);
  await expect(navigator(page)).toBeVisible();
  const before = await width(pages(page));

  await page.getByRole('button', { name: 'Hide the left side' }).click();
  await expect(navigator(page)).toBeHidden();
  await expect(strip(page)).toBeHidden();
  const show = page.getByRole('button', { name: 'Show the left side' });
  await expect(show).toBeFocused();
  await page.getByRole('button', { name: 'Hide the list of tools' }).click();
  await expect(list(page)).toBeHidden();
  expect(await width(pages(page))).toBeGreaterThan(before + 400);

  await page.keyboard.press('Shift+F4');
  await expect(list(page)).toBeVisible();
  await page.keyboard.press('F4');
  await expect(navigator(page)).toBeVisible();
  await page.keyboard.press('F4');
  await expect(navigator(page)).toBeHidden();
  // They stay as they are in another workspace.
  await page.keyboard.press('Control+3');
  await expect(strip(page)).toBeHidden();
  await show.click();
  await expect(navigator(page)).toBeVisible();
});

test('the icons on the left open one panel at a time', async ({ page }) => {
  await openReport(page, 1280);
  // A window of this size begins with the icons alone.
  await expect(navigator(page)).toBeHidden();
  const icon = (/** @type {string} */ name) => strip(page).getByRole('button', { name });
  await icon('Navigator').click();
  await expect(navigator(page)).toBeVisible();
  await icon('Attachments and layers').click();
  await expect(navigator(page)).toBeHidden();
  const files = page.getByRole('complementary', { name: 'Document' });
  await expect(files).toBeVisible();
  await icon('Attachments and layers').click();
  await expect(files).toBeHidden();
});

test('Organize begins with its pages and leaves the navigator as it was', async ({ page }) => {
  await openReport(page, 1280);
  await list(page).getByRole('button', { name: 'Organize' }).click();
  const own = page.getByRole('complementary', { name: 'Pages' });
  await expect(own).toBeVisible();
  await strip(page).getByRole('button', { name: 'Pages' }).click();
  await expect(own).toBeHidden();
  await page.getByRole('button', { name: 'Close Organize' }).click();
  await expect(navigator(page)).toBeHidden();
  await expect(page.getByRole('toolbar', { name: 'Document tools' })).toBeVisible();
});

test('the list has names while reading and only icons beside the panels of a tool', async ({
  page,
}) => {
  await openReport(page, 1280);
  expect(await width(list(page))).toBeGreaterThan(200);
  await page.keyboard.press('Control+f');
  await expect.poll(() => width(list(page))).toBeLessThan(60);
  await page
    .getByRole('complementary', { name: 'Search' })
    .getByRole('button', { name: 'Close' })
    .click();
  await expect.poll(() => width(list(page))).toBeGreaterThan(200);

  const edit = list(page).getByRole('button', { name: 'Edit' });
  await edit.click();
  await expect(edit).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('toolbar', { name: 'Edit tools' })).toBeVisible();
  expect(await width(list(page))).toBeLessThan(60);

  const convert = list(page).getByRole('button', { name: 'Convert' });
  await expect(convert).toHaveAttribute('aria-disabled', 'true');
  await convert.focus();
  await expect(page.getByRole('tooltip')).toContainText('Not built yet');
});

test('the toolbar of every workspace fits in every window', async ({ page }) => {
  await openReport(page, 1280);
  for (const size of [960, 1100, 1120, 1280]) {
    await page.setViewportSize({ width: size, height: 720 });
    for (const [key, name] of /** @type {const} */ ([
      ['3', 'Review'],
      ['4', 'Edit'],
      ['5', 'Organize'],
      ['6', 'Protect'],
      ['7', 'Process'],
    ])) {
      await page.keyboard.press(`Control+${key}`);
      const close = page.getByRole('button', { name: `Close ${name}` });
      await expect(close, `${name}, ${size} px`).toBeInViewport({ ratio: 1 });
      const hidden = await close.locator('..').evaluate((bar) => {
        const parts = [bar, ...bar.children];
        return Math.max(...parts.map((part) => part.scrollWidth - part.clientWidth));
      });
      expect(hidden, `${name}, ${size} px`).toBeLessThanOrEqual(1);
    }
  }
});

for (const scheme of /** @type {const} */ (['light', 'dark'])) {
  test(`the sides have no accessibility problems in the ${scheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await openReport(page, 1440);
    const check = async () =>
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await check();
    await page.keyboard.press('Control+4');
    await expect(page.getByRole('button', { name: 'Close Edit' })).toBeVisible();
    await check();
    await page.keyboard.press('F4');
    await page.keyboard.press('Shift+F4');
    await expect(list(page)).toBeHidden();
    await check();
  });
}
