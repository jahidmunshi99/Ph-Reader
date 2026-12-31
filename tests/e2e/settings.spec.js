/**
 * @file The settings that change how the window and documents look (S20), and what they do.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { makePdf, numberedPdf } from '../pdf-builder.js';
import { nativeCalls, openApp, openFiles, pretendNative } from './native-mock.js';

/** @typedef {import('@playwright/test').Page} Page */

const report = { name: 'Report.pdf', bytes: numberedPdf(12) };
const linked = {
  name: 'Linked.pdf',
  bytes: makePdf({ pages: [{ lines: ['A link'], link: 'https://example.com/a' }] }),
};

const pages = (/** @type {Page} */ page) => page.getByRole('region', { name: /^Pages of/ });
const pageField = (/** @type {Page} */ page) => page.getByRole('textbox', { name: /^Page, of/ });
const callsOf = async (/** @type {Page} */ page, /** @type {string} */ name) =>
  (await nativeCalls(page)).filter(({ command }) => command === name);
const background = (/** @type {import('@playwright/test').Locator} */ part) =>
  part.evaluate((element) => getComputedStyle(element).backgroundColor);

// The part of a switch that is seen and clicked; the control inside it is only spoken.
const switchOf = (/** @type {Page} */ page, /** @type {string} */ name) =>
  page.locator('label').filter({ has: page.getByRole('switch', { name }) });

const sectionsOf = (/** @type {Page} */ page) =>
  page.getByRole('navigation', { name: 'Sections of Settings' });

/**
 * Opens Settings.
 *
 * @param {Page} page The page.
 * @param {string} [section] The section to go to.
 */
async function openSettings(page, section) {
  await page.keyboard.press('Control+,');
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  if (section) await goTo(page, section);
}

/**
 * Goes to a section of Settings.
 *
 * @param {Page} page The page.
 * @param {string} section Its name.
 */
async function goTo(page, section) {
  await sectionsOf(page).getByRole('button', { name: section }).click();
  await expect(page.getByRole('heading', { name: section, level: 2 })).toBeFocused();
}

/**
 * Chooses from a list in Settings.
 *
 * @param {Page} page The page.
 * @param {string} name The setting.
 * @param {string} choice What to choose.
 */
async function choose(page, name, choice) {
  await page.getByRole('button', { name }).click();
  await page.getByRole('option', { name: choice }).click();
}

test.beforeEach(async ({ page }) => {
  await pretendNative(page, { os: 'windows', arch: 'x86_64' });
  await openApp(page);
});

test('shows one section at a time', async ({ page }) => {
  await openSettings(page);
  await expect(page.getByRole('button', { name: 'Open Windows Settings' })).toBeVisible();
  const names = await sectionsOf(page).getByRole('button').allTextContents();
  expect(names).toHaveLength(11);
  const headings = page.getByRole('heading', { level: 2 });
  for (const name of names) {
    await goTo(page, name);
    await expect(headings).toHaveCount(1);
    await expect(sectionsOf(page).locator('[aria-current]')).toHaveText(name);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations).toEqual([]);
  }

  // The search finds settings of every section, and a section ends it.
  await page.getByRole('searchbox', { name: 'Search all settings' }).fill('comments');
  await expect(headings).toHaveText(['Editing', 'Print']);
  await expect(sectionsOf(page).locator('[aria-current]')).toHaveCount(0);
  await goTo(page, 'OCR languages');
  await expect(page.getByText('Included', { exact: true })).toHaveCount(2);
  await expect(headings).toHaveCount(1);
});

test('compact spacing makes rows lower at once', async ({ page }) => {
  await openSettings(page, 'Appearance');
  const row = sectionsOf(page).getByRole('button', { name: 'Reading' });
  const height = async () => (await row.boundingBox())?.height;
  expect(await height()).toBe(36);
  await page.getByRole('radio', { name: 'Compact' }).click();
  await expect.poll(height).toBe(32);
});

test('new documents open with the chosen zoom, page view and surroundings', async ({ page }) => {
  await openSettings(page, 'Reading');
  await choose(page, 'Open documents at', 'Actual size');
  await choose(page, 'Page view', 'Single page');
  await goTo(page, 'Appearance');
  await choose(page, 'Area around pages', 'Dark');
  await openFiles(page, report);
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Zoom, 100 %' })).toBeVisible();
  await expect(page.locator('.pdfViewer .page')).toHaveCount(1);
  expect(await background(pages(page))).toBe('rgb(14, 16, 19)');
});

test('a document goes on where it was left', async ({ page }) => {
  await page.evaluate(() => {
    /** @type {any} */ (window).nativeCommands.last_page = () => 7;
  });
  await openFiles(page, report);
  await expect(page.getByText('Page 7 of the report')).toBeVisible();
  await expect(pageField(page)).toHaveValue('7');
  await page.keyboard.press('End');
  const left = async () => (await callsOf(page, 'leave_page')).at(-1)?.args.page;
  await expect.poll(left).toBe(12);
  await page.keyboard.press('Home');
  await expect(pageField(page)).toHaveValue('1');
  await page.keyboard.press('Control+w');
  await expect.poll(left).toBe(1);
  // It is written down before the file is closed, because that is how the native side finds it.
  await expect.poll(async () => (await callsOf(page, 'close_document')).length).toBe(1);
  const order = (await nativeCalls(page)).map(({ command }) => command);
  expect(order.lastIndexOf('leave_page')).toBeLessThan(order.indexOf('close_document'));
});

test('a file that has fewer pages now opens at its last one', async ({ page }) => {
  await page.evaluate(() => {
    /** @type {any} */ (window).nativeCommands.last_page = () => 90;
  });
  await openFiles(page, report);
  await expect(pageField(page)).toHaveValue('12');
});

test('nothing is remembered when that is switched off', async ({ page }) => {
  await openSettings(page, 'Reading');
  await switchOf(page, 'Continue where I stopped').click();
  await openFiles(page, report);
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
  await page.keyboard.press('End');
  await expect(pageField(page)).toHaveValue('12');
  await page.keyboard.press('Control+w');
  await expect.poll(async () => (await callsOf(page, 'close_document')).length).toBe(1);
  expect(await callsOf(page, 'last_page')).toEqual([]);
  expect(await callsOf(page, 'leave_page')).toEqual([]);
});

test('a switch further down comes into view when the keyboard reaches it', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 480 });
  await openSettings(page, 'Print');
  const name = 'Black and white';
  await expect(switchOf(page, name)).not.toBeInViewport();
  await page.getByRole('switch', { name }).focus();
  await expect(switchOf(page, name)).toBeInViewport();
});

test('links are marked, and open without a question when the person wants that', async ({
  page,
}) => {
  await openFiles(page, linked);
  const link = pages(page).locator('.linkAnnotation > a');
  await expect(link).toBeVisible();
  expect(await background(link)).toBe('rgba(0, 0, 0, 0)');
  await link.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('https://example.com/a');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  expect(await callsOf(page, 'open_link')).toEqual([]);

  await openSettings(page, 'Reading');
  await switchOf(page, 'Highlight links').click();
  await goTo(page, 'Privacy and network');
  await switchOf(page, 'Ask before opening web links').click();
  await page.keyboard.press('Control+Tab');
  await expect(link).toBeVisible();
  expect(await background(link)).not.toBe('rgba(0, 0, 0, 0)');
  await link.click();
  await expect
    .poll(async () => (await callsOf(page, 'open_link'))[0]?.args)
    .toEqual({
      url: 'https://example.com/a',
    });
  await expect(dialog).toHaveCount(0);

  // An address that does not open is shown with the reason.
  await page.evaluate(() => {
    /** @type {any} */ (window).nativeCommands.open_link = () => {
      throw { code: 'LINK_NOT_ALLOWED', message: 'no' };
    };
  });
  await link.click();
  await expect(dialog).toContainText('https://example.com/a');
});
