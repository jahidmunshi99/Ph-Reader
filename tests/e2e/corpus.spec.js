/**
 * @file The compatibility suite of the reader: one document for every kind of PDF that Phase 2
 * promises to show. The list is also in `docs/modules/reader/README.md`.
 */
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { makePdf, numberedPdf } from '../pdf-builder.js';
import { nativeCalls, openApp, openFiles, pretendNative } from './native-mock.js';
import { inkOn } from './page-ink.js';

/** @typedef {import('@playwright/test').Page} Page */

const fixture = (/** @type {string} */ name) => ({
  name,
  bytes: readFileSync(`tests/fixtures/${name}`),
});
const pageField = (/** @type {Page} */ page) => page.getByRole('textbox', { name: /^Page, of/ });
const textOf = (/** @type {Page} */ page) => page.locator('.textLayer').first();

/**
 * Searches and gives the line with the number of matches.
 *
 * @param {Page} page The page.
 * @param {string} query What to find.
 */
async function search(page, query) {
  await page.keyboard.press('Control+f');
  await page.getByRole('searchbox', { name: 'Search in this document' }).fill(query);
}

/** @type {string[]} */
let problems = [];

test.beforeEach(async ({ page }) => {
  problems = [];
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  page.on('dialog', (dialog) => problems.push(`dialog: ${dialog.message()}`));
  await pretendNative(page, { os: 'windows', arch: 'x86_64' });
  await page.setViewportSize({ width: 1280, height: 900 });
  await openApp(page);
});

test('Bengali and English with embedded fonts', async ({ page }) => {
  await openFiles(page, fixture('bengali.pdf'));
  await expect.poll(() => inkOn(page, 1)).toBeGreaterThan(2000);
  await expect(textOf(page)).toContainText('Ph Reader');
  await search(page, 'বাংলা');
  await expect(page.getByText('2 matches on 1 page')).toBeVisible();
  expect(problems).toEqual([]);
});

test('scans in grey, CMYK and JPEG 2000', async ({ page }) => {
  await openFiles(page, fixture('scan.pdf'));
  for (const number of [1, 2, 3]) {
    await expect(pageField(page)).toBeVisible();
    await pageField(page).fill(String(number));
    await page.keyboard.press('Enter');
    await expect.poll(() => inkOn(page, number)).toBeGreaterThan(10_000);
  }
  await search(page, 'scan');
  await expect(page.getByText('3 pages have no text')).toBeVisible();
  expect(problems).toEqual([]);
});

test('an old Japanese encoding without its font', async ({ page }) => {
  await openFiles(page, fixture('japanese.pdf'));
  await expect(textOf(page)).toHaveText('東京都の水道');
  expect(problems).toEqual([]);
});

test('a filled form with comments; scripts and programs do not start', async ({ page }) => {
  await openFiles(page, fixture('form.pdf'));
  await expect(page.getByText('Application form').first()).toBeVisible();
  await expect.poll(() => inkOn(page, 1)).toBeGreaterThan(300);
  const links = page.locator('.annotationLayer a');
  for (const link of await links.all()) await link.click();
  await page.locator('.annotationLayer section').first().click({ force: true });
  const commands = (await nativeCalls(page)).map(({ command }) => command);
  expect(commands).not.toContain('open_link');
  expect(problems).toEqual([]);
});

test('an XFA form says that it is not supported', async ({ page }) => {
  await openFiles(page, fixture('xfa.pdf'));
  await expect(page.getByText('This form was made with XFA')).toBeVisible();
  await expect(page.getByText('Please wait.')).toBeVisible();
  expect(problems).toEqual([]);
});

test('a damaged table of the objects is made again', async ({ page }) => {
  const whole = numberedPdf(8).toString('latin1');
  // Everything after the first line moves, so no place in the table is right any more.
  const bytes = Buffer.from(whole.replace('\n', `\n%${'x'.repeat(300)}\n`), 'latin1');
  await openFiles(page, { name: 'Moved.pdf', bytes });
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
  await expect(page.getByText('/ 8')).toBeVisible();
});

test('a file that lost its end says that it is damaged', async ({ page }) => {
  const whole = numberedPdf(8);
  await openFiles(page, { name: 'Cut.pdf', bytes: whole.subarray(0, whole.length / 2) });
  await expect(page.getByRole('alert')).toContainText('Cut.pdf cannot be shown');
  await expect(page.getByRole('alert')).toContainText('too damaged to be read');
});

test('one broken page does not stop the others', async ({ page }) => {
  const text = numberedPdf(3).toString('latin1');
  const broken = text.replace('(Page 2 of the report) Tj', '[[<</// (Page 2 of t ((((');
  await openFiles(page, { name: 'Broken.pdf', bytes: Buffer.from(broken, 'latin1') });
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
  await pageField(page).fill('3');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Page 3 of the report')).toBeInViewport();
});

test('very large and very small pages', async ({ page }) => {
  const bytes = makePdf({
    pages: [
      { lines: ['A plan'], size: [14_400, 14_400] },
      { lines: ['A label'], size: [120, 90] },
    ],
  });
  await openFiles(page, { name: 'Sizes.pdf', bytes });
  await page.getByRole('button', { name: /^Zoom, / }).click();
  await page.getByRole('menuitem', { name: 'Fit page' }).click();
  await expect(page.locator('.page[data-page-number="1"] canvas').first()).toBeVisible();
  await page.getByRole('button', { name: /^Zoom, / }).click();
  await page.getByRole('menuitem', { name: '400 %' }).click();
  await pageField(page).fill('2');
  await page.keyboard.press('Enter');
  await expect(page.locator('.page[data-page-number="2"] canvas').first()).toBeVisible();
  expect(problems).toEqual([]);
});

test('1,500 pages stay quick', async ({ page }) => {
  test.setTimeout(60_000);
  const long = { name: 'Long.pdf', bytes: numberedPdf(1500) };
  /**
   * @param {string} what What is measured.
   * @param {number} most Milliseconds that must be enough even on a slow test machine.
   * @param {() => Promise<unknown>} work What to do.
   */
  const measure = async (what, most, work) => {
    const start = performance.now();
    await work();
    const time = Math.round(performance.now() - start);
    test.info().annotations.push({ type: what, description: `${time} ms` });
    console.log(`1,500 pages, ${what}: ${time} ms`);
    expect(time, what).toBeLessThan(most);
  };
  await measure('first page', 6000, async () => {
    await openFiles(page, long);
    await expect(page.getByText('Page 1 of the report')).toBeVisible();
  });
  await measure('jump to the last page', 4000, async () => {
    await pageField(page).fill('1500');
    await page.keyboard.press('Enter');
    await expect(page.getByText('Page 1500 of the report')).toBeInViewport();
  });
  // WebKit takes 2.3 to 2.9 s on GitHub's faster machines and up to about 4.8 s on its slower ones.
  await measure('navigator', 10_000, async () => {
    await page.getByRole('button', { name: 'Navigator', exact: true }).click();
    await expect(page.getByRole('treeitem', { name: 'Page 1500' }).locator('img')).toBeVisible({
      timeout: 10_000,
    });
  });
  // WebKit takes 5 s on GitHub's faster machines and up to about 20 s on its slower ones.
  await measure('search', 35_000, async () => {
    await search(page, 'lazy');
    await expect(page.getByText('1500 matches on 1500 pages')).toBeVisible({ timeout: 35_000 });
  });
  // Only the pages near the visible ones are drawn, whatever the length.
  expect(await page.locator('.page canvas').count()).toBeLessThan(15);
  expect(problems).toEqual([]);
});
