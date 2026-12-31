/**
 * @file Changing words that a page has already. The native side is a stand-in here; what it writes into
 * files is tested in `src-tauri/tests/words.rs`.
 */
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { makePdf } from '../pdf-builder.js';
import { nativeCalls, openApp, openFiles, pretendNative } from './native-mock.js';

/** @typedef {import('@playwright/test').Page} Page */

const report = {
  name: 'Report.pdf',
  bytes: makePdf({
    pages: [
      { lines: ['Invoice 120', 'Paid on Monday', 'Thank you'] },
      { lines: ['Invoice 121', 'Second line'], rotate: 90 },
    ],
  }),
};

const words = (/** @type {Page} */ page, /** @type {string} */ text) =>
  page.getByRole('button', { name: `Change “${text}”` });
const field = (/** @type {Page} */ page) =>
  page.getByRole('textbox', { name: 'Words of the page' });
const tools = (/** @type {Page} */ page) => page.getByRole('toolbar', { name: 'Edit tools' });

/**
 * Saves a copy and gives the objects that were sent.
 *
 * @param {Page} page The page.
 * @returns {Promise<any[]>} The objects.
 */
async function savedObjects(page) {
  const count = async () =>
    (await nativeCalls(page)).filter(({ command }) => command === 'save_document').length;
  const before = await count();
  await page.keyboard.press('Control+Shift+S');
  await expect.poll(count).toBe(before + 1);
  const calls = await nativeCalls(page);
  return calls.findLast(({ command }) => command === 'save_document')?.args.changes.objects;
}

/**
 * Opens a file in Edit.
 *
 * @param {Page} page The page.
 * @param {{ name: string, bytes: Buffer }} file The file.
 */
async function openInEdit(page, file) {
  await openFiles(page, file);
  await expect(page.locator('.textLayer span').first()).toBeVisible();
  await page.keyboard.press('Control+4');
  await expect(tools(page)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await pretendNative(page, { os: 'windows', arch: 'x86_64' });
  await openApp(page);
});

test('a click on words changes them, and undo brings them back', async ({ page }) => {
  await openInEdit(page, report);
  await words(page, 'Invoice 120').click();
  await expect(field(page)).toHaveValue('Invoice 120');
  await expect(field(page)).toBeFocused();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
  await field(page).fill('Invoice 135');
  await page.keyboard.press('Control+Enter');

  await expect(page.locator('.objects text')).toHaveText('Invoice 135');
  await expect(words(page, 'Invoice 120')).toHaveCount(0);
  await expect(words(page, 'Paid on Monday')).toBeVisible();
  const [object, ...others] = await savedObjects(page);
  expect(others).toEqual([]);
  expect(object).toMatchObject({
    kind: 'textBox',
    page: 1,
    text: 'Invoice 135',
    lines: ['Invoice 135'],
    font: 'sans',
    isBold: false,
    fontSize: 14,
    color: '#000000',
    replaces: { paper: '#ffffff', hasFont: false },
  });
  // The new words stand where the old ones did: 56 from the left and 70 from the top.
  expect(object.rect[0]).toBeCloseTo(53);
  expect(object.rect[3]).toBeCloseTo(842 - 70 + 0.95 * 14 + 3);
  const [left, bottom, right, top] = object.replaces.area;
  expect(left).toBeCloseTo(56);
  expect(right).toBeGreaterThan(120);
  expect(bottom).toBeGreaterThan(772);
  expect(top).toBeLessThan(780);

  await page.keyboard.press('Control+z');
  await expect(page.locator('.objects text')).toHaveCount(0);
  await expect(words(page, 'Invoice 120')).toBeVisible();
});

test('changed words can change again, look different and go', async ({ page }) => {
  await openInEdit(page, report);
  await words(page, 'Thank you').click();
  await field(page).fill('Thanks');
  await page.keyboard.press('Control+Enter');
  await tools(page).getByRole('button', { name: 'Bold' }).click();
  await tools(page).getByRole('button', { name: 'Edit the words' }).click();
  await expect(field(page)).toHaveValue('Thanks');
  await field(page).fill('Many thanks');
  await page.keyboard.press('Control+Enter');
  expect(await savedObjects(page)).toMatchObject([{ text: 'Many thanks', isBold: true }]);

  await tools(page).getByRole('button', { name: 'Delete' }).click();
  await expect(tools(page).getByRole('button', { name: 'Delete' })).toHaveCount(0);
  await expect(words(page, 'Thank you')).toHaveCount(0);
  expect(await savedObjects(page)).toMatchObject([{ text: '' }]);
});

test('Escape and unchanged words leave the page as it is', async ({ page }) => {
  await openInEdit(page, report);
  await words(page, 'Paid on Monday').click();
  await field(page).fill('Something');
  await page.keyboard.press('Escape');
  await expect(field(page)).toHaveCount(0);
  await words(page, 'Paid on Monday').click();
  await words(page, 'Thank you').click();
  await expect(field(page)).toHaveValue('Thank you');
  await field(page).fill('');
  await page.keyboard.press('Control+Enter');
  expect(await savedObjects(page)).toMatchObject([{ text: '' }]);
});

test('works with the keyboard and on a turned page', async ({ page }) => {
  await openInEdit(page, report);
  await words(page, 'Invoice 120').focus();
  await page.keyboard.press('ArrowDown');
  await expect(words(page, 'Paid on Monday')).toBeFocused();
  await page.keyboard.press('Enter');
  await field(page).fill('Paid');
  await page.keyboard.press('Control+Enter');

  await page.getByRole('region', { name: /^Pages of/ }).focus();
  await page.keyboard.press('Control+g');
  await page.keyboard.type('2');
  await page.keyboard.press('Enter');
  // Its words lie on their side for the person, so they cannot be changed there.
  await expect(page.locator('.page[data-page-number="2"] .textLayer span').first()).toBeVisible();
  await expect(words(page, 'Second line')).toHaveCount(0);
  await expect(page.getByText('No words on this page can be changed.')).toBeVisible();
});

test('uses the font of the file as long as it has the letters', async ({ page }) => {
  const bytes = readFileSync(new URL('../fixtures/letter.pdf', import.meta.url));
  await openInEdit(page, { name: 'Letter.pdf', bytes });
  const font = tools(page).getByRole('button', { name: /Font$/ });
  await words(page, 'Blue pens').click();
  await field(page).fill('Black pens');
  await page.keyboard.press('Control+Enter');
  await expect(page.locator('.objects text')).toHaveAttribute('font-family', /^"g_d/);
  await expect(font).toContainText('As in the file');
  const [object] = await savedObjects(page);
  expect(object).toMatchObject({ color: '#1c2b3a', fontSize: 12, replaces: { hasFont: true } });
  expect(object.own.lines[0]).toHaveLength('Black pens'.length);

  // The bold words on the coloured surface have a font of their own.
  await words(page, '14 days').click();
  await field(page).fill('§ 7');
  await expect(page.getByText('“§” is not in the font of this file')).toBeVisible();
  await page.keyboard.press('Control+Enter');
  await expect(font).toContainText('Helvetica');
  const [, bold] = await savedObjects(page);
  expect(bold).toMatchObject({ isBold: true, replaces: { paper: '#fff3c4', hasFont: true } });
  expect(bold.own).toBeUndefined();

  // Another font can be taken, and that of the file again.
  await page.keyboard.press('Control+z');
  await words(page, '30').click();
  await field(page).fill('12');
  await page.keyboard.press('Control+Enter');
  await font.click();
  await page.getByRole('option', { name: 'Times' }).click();
  await expect(font).toContainText('Times');
  await font.click();
  await page.getByRole('option', { name: 'As in the file' }).click();
  await expect(font).toContainText('As in the file');
});

test('says why words cannot be changed', async ({ page }) => {
  await openInEdit(page, report);
  const answer = (/** @type {string} */ words) =>
    page.evaluate((words) => {
      /** @type {any} */ (window).nativeCommands.find_words = () => words;
    }, words);
  await answer('unseen');
  await words(page, 'Thank you').click();
  await expect(page.getByText('These words cannot be changed')).toBeVisible();
  await expect(page.getByText(/part of a scanned picture/)).toBeVisible();
  await expect(field(page)).toHaveCount(0);
  await answer('none');
  await words(page, 'Thank you').click();
  await expect(page.getByText(/cover them with an overlay/)).toBeVisible();
  await answer('seen');
  await words(page, 'Thank you').click();
  await expect(field(page)).toBeFocused();
  await expect(page.getByText('These words cannot be changed')).toHaveCount(0);
});
