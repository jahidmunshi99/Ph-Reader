/**
 * @file Redaction in the Protect workspace. The native side is a stand-in here; what it takes out of
 * files is tested in `src-tauri/tests/redaction.rs`.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { makePdf } from '../pdf-builder.js';
import { fadedIn } from './fade.js';
import { nativeCalls, openApp, openFiles, pretendNative } from './native-mock.js';
import { drag, settledBox } from './pointer.js';

/** @typedef {import('@playwright/test').Page} Page */

const lease = {
  name: 'Lease.pdf',
  bytes: makePdf({
    pages: [
      { lines: ['Lease agreement', 'Account 0123 4567 8901', 'Tenant Farhana Akter'] },
      { lines: ['Pay to account 0123 4567 8901', 'by the fifth day'] },
    ],
  }),
};

const toolbar = (/** @type {Page} */ page) =>
  page.getByRole('toolbar', { name: 'Protection tools' });
const tool = (/** @type {Page} */ page, /** @type {string} */ name) =>
  toolbar(page).getByRole('button', { name });
const list = (/** @type {Page} */ page) => page.getByRole('complementary', { name: 'Marks' });
const items = (/** @type {Page} */ page) => list(page).getByRole('listitem');
const onPages = (/** @type {Page} */ page) => page.locator('button.redact-mark');
const apply = (/** @type {Page} */ page) =>
  page.getByRole('button', { name: 'Apply redactions…', exact: true });
const line = (/** @type {Page} */ page, /** @type {string} */ text) =>
  page.locator('.textLayer span', { hasText: text }).first();

/**
 * Drags over a line.
 *
 * @param {Page} page The page.
 * @param {string} text Its words.
 */
async function chooseLine(page, text) {
  const box = await settledBox(line(page, text));
  const y = box.y + box.height / 2;
  await drag(page, [box.x + 1, y], [box.x + box.width - 1, y]);
}

/**
 * Gives what was asked for last.
 *
 * @param {Page} page The page.
 * @returns {Promise<any>} The arguments of the native command.
 */
async function lastWish(page) {
  return (await nativeCalls(page)).findLast(({ command }) => command === 'redact_document')?.args;
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await pretendNative(page, { os: 'windows', arch: 'x86_64' });
  await openApp(page);
  await openFiles(page, lease);
  await expect(line(page, 'Lease agreement')).toBeVisible();
  await page.keyboard.press('Control+6');
});

test('marks words and areas, and takes marks away again', async ({ page }) => {
  await expect(apply(page)).toBeDisabled();
  await tool(page, 'Mark text').click();
  await chooseLine(page, 'Tenant Farhana');
  await expect(items(page)).toHaveCount(1);
  await expect(items(page).first()).toContainText('Tenant Farhana Akter');
  // The words can still be read, and the tool stays in use.
  await chooseLine(page, 'Account 0123');
  await expect(items(page)).toHaveCount(2);
  // In the order of the page.
  await expect(items(page).first()).toContainText('Account 0123 4567 8901');
  // The same place is not marked twice.
  await chooseLine(page, 'Account 0123');
  await expect(items(page)).toHaveCount(2);

  await tool(page, 'Mark area').click();
  const box = await settledBox(line(page, 'Tenant Farhana'));
  await drag(page, [box.x, box.y + 60], [box.x + 120, box.y + 110]);
  await expect(items(page)).toHaveCount(3);
  await expect(items(page).last()).toContainText('Area 1');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await tool(page, 'Mark area').click();
  await onPages(page).last().focus();
  await page.keyboard.press('Delete');
  await expect(items(page)).toHaveCount(2);
  await list(page).getByRole('button', { name: 'Unmark Tenant Farhana Akter' }).click();
  await expect(items(page)).toHaveCount(1);
  await list(page).getByRole('button', { name: 'Unmark all' }).click();
  await expect(items(page)).toHaveCount(0);
  await expect(onPages(page)).toHaveCount(0);
});

test('makes, moves and resizes an area with the keyboard', async ({ page }) => {
  await tool(page, 'Mark area').click();
  await page.getByRole('region', { name: 'Pages of Lease.pdf' }).focus();
  await page.keyboard.press('Enter');
  const mark = onPages(page).first();
  await expect(mark).toBeFocused();
  const before = await settledBox(mark);
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Shift+ArrowDown');
  const moved = await settledBox(mark);
  expect(moved.x).toBeGreaterThan(before.x + 5);
  expect(moved.y).toBeGreaterThan(before.y + 5);
  await page.keyboard.press('Control+Shift+ArrowRight');
  const wide = await settledBox(mark);
  expect(wide.width).toBeGreaterThan(moved.width + 5);
  expect(wide.x).toBeCloseTo(moved.x, 0);
});

test('marks what the search has found, on pages that were not drawn too', async ({ page }) => {
  await tool(page, 'Mark search results…').click();
  await page.keyboard.type('0123 4567 8901');
  await page.getByRole('button', { name: 'Mark all 2 results' }).click();
  await expect(items(page)).toHaveCount(2);
  await expect(list(page)).toContainText('Page 2');

  const text = await settledBox(line(page, 'Account 0123'));
  const mark = await settledBox(onPages(page).first());
  // "Account " is about a quarter of the line.
  expect(mark.x).toBeGreaterThan(text.x + text.width * 0.2);
  expect(mark.x + mark.width).toBeCloseTo(text.x + text.width, -1);
  expect(Math.abs(mark.y + mark.height / 2 - (text.y + text.height / 2))).toBeLessThan(6);
});

test('asks first, saves a new file and says what is still elsewhere', async ({ page }) => {
  await tool(page, 'Mark text').click();
  await chooseLine(page, 'Account 0123');
  await list(page).getByText('Metadata (author, company)').click();
  await apply(page).click();
  const dialog = page.getByRole('dialog', { name: 'Apply 1 redaction?' });
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await expect(dialog).toContainText('Saved as Lease (redacted).pdf');
  await expect(dialog).toContainText('The original file stays unchanged');
  await expect(dialog).not.toContainText('Metadata such as author');
  await fadedIn(dialog);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  // In the new file the words are gone from the first page only.
  const bytes = makePdf({
    pages: [{ lines: ['Lease agreement'] }, { lines: ['Account 0123 4567 8901'] }],
  });
  await page.evaluate(
    (base64) => /** @type {any} */ (window).setRedactedFile(base64),
    bytes.toString('base64'),
  );
  await dialog.getByRole('button', { name: 'Apply and save new file' }).click();
  const report = page.getByRole('dialog', { name: 'The new file was checked' });
  await expect(report).toContainText('Nothing is left under 1 mark');
  await expect(report).toContainText('8 characters removed · 1 image cleaned');
  await expect(report).toContainText('“Account 0123 4567 8901” is still in other places');
  await expect(report).toContainText('Page 2');
  await fadedIn(report);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await report.getByRole('button', { name: 'Close' }).last().click();
  await expect(report).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Lease (redacted).pdf', exact: true }),
  ).toHaveAttribute('aria-current', 'page');

  const { redaction, name } = await lastWish(page);
  expect(name).toBe('Lease (redacted).pdf');
  expect(redaction).toMatchObject({
    flat: [],
    removesComments: true,
    removesMetadata: false,
    removesHidden: true,
  });
  expect(redaction.places).toHaveLength(1);
  expect(redaction.places[0].page).toBe(1);
  const [left, bottom, right, top] = redaction.places[0].rect;
  expect(right - left).toBeGreaterThan(80);
  expect(top - bottom).toBeGreaterThan(8);
  // The marks of the original are still there.
  await page.getByRole('button', { name: 'Lease.pdf', exact: true }).click();
  await expect(items(page)).toHaveCount(1);
});

test('asks before pages become pictures, and is silent when that is wished', async ({ page }) => {
  await page.evaluate(() => {
    /** @type {any} */ (window).nativeHardPages.push(1);
  });
  await tool(page, 'Mark area').click();
  const box = await settledBox(line(page, 'Lease agreement'));
  await drag(page, [box.x, box.y], [box.x + 100, box.y + 40]);
  await apply(page).click();
  const dialog = page.getByRole('dialog', { name: 'Apply 1 redaction?' });
  await dialog.getByText('Check the new file afterwards').click();
  await dialog.getByRole('button', { name: 'Apply and save new file' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Page 1 has to become a picture');
  await dialog.getByRole('button', { name: 'Continue with pictures' }).click();
  await expect(
    page.getByRole('button', { name: 'Lease (redacted).pdf', exact: true }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const { flat } = (await lastWish(page)).redaction;
  expect(flat).toEqual([{ page: 1, image: expect.any(String) }]);
  const pictures = (await nativeCalls(page)).filter(({ command }) => command === 'add_picture');
  expect(pictures).toHaveLength(1);
});

test('says when nothing was written', async ({ page }) => {
  await tool(page, 'Mark text').click();
  await chooseLine(page, 'Account 0123');
  await page.evaluate(() => {
    /** @type {any} */ (window).nativeCommands.redact_document = () => {
      throw { code: 'OUTPUT_NOT_VALID', message: 'left' };
    };
  });
  await apply(page).click();
  const dialog = page.getByRole('dialog', { name: 'Apply 1 redaction?' });
  await dialog.getByText('Turn marked pages into pictures').click();
  await dialog.getByRole('button', { name: 'Apply and save new file' }).click();
  await expect(dialog.getByRole('alert')).toContainText('The new file was not made');
  expect((await lastWish(page)).redaction.flat).toHaveLength(1);
});
