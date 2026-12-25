/**
 * @file Filling in a form (S13). The native side is a stand-in here; what it writes into files is
 * tested in `src-tauri/tests/forms.rs`.
 */
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { numberedPdf } from '../pdf-builder.js';
import { fadedIn } from './fade.js';
import { nativeCalls, openApp, openFiles, pretendNative } from './native-mock.js';
import { inkOfImage, inkOn } from './page-ink.js';

/** @typedef {import('@playwright/test').Page} Page */

const read = (/** @type {string} */ name) => readFileSync(`tests/fixtures/${name}`);
const application = { name: 'Application.pdf', bytes: read('application.pdf') };

const list = (/** @type {Page} */ page) => page.getByRole('complementary', { name: 'Fields' });
const button = (/** @type {Page} */ page, /** @type {string} */ name) =>
  page.getByRole('button', { name, exact: true });

/**
 * Opens a file in Forms.
 *
 * @param {Page} page The page.
 * @param {{ name: string, bytes: Buffer }} file The file.
 */
async function openIn(page, file) {
  await openFiles(page, file);
  await expect(page.locator('.page canvas').first()).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Tools' })
    .getByRole('button', { name: 'Fill forms' })
    .click();
  await expect(page.getByRole('toolbar', { name: 'Form tools' })).toBeVisible();
}

/**
 * Gives the fields that the last save has written.
 *
 * @param {Page} page The page.
 * @returns {Promise<any[]>} What the native command got for them.
 */
async function savedFields(page) {
  const find = async () =>
    (await nativeCalls(page)).findLast(({ command }) => command === 'save_document')?.args;
  await expect.poll(find).toBeTruthy();
  return /** @type {any} */ (await find()).changes.fields;
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await pretendNative(page, { os: 'windows', arch: 'x86_64' });
  await openApp(page);
  // The native side finds the name of a group of buttons.
  await page.evaluate(() => {
    /** @type {any} */ (window).nativeReadings['Application.pdf'] = {
      labels: ['13R', '16R'].map((object) => ({ object, text: 'Connection type' })),
    };
  });
});

test('fills in every kind of field and saves a copy', async ({ page }) => {
  await openIn(page, application);
  await expect(list(page)).toContainText('1 of 9 filled · 4 required left');
  await page.getByLabel('Full name').click();
  await page.keyboard.type('Nusrat Jahan');
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('National ID number')).toBeFocused();
  await page.keyboard.type('12345678901');
  await expect(page.getByLabel('National ID number')).toHaveValue('1234567890');
  await page.getByLabel('Address').fill('House 12\nRoad 4');
  await page.getByLabel('Connection type: Domestic').check();
  await page.getByLabel('Preferred date').fill('24/12/2026');
  await page.getByLabel('Pipe size').selectOption('One inch');
  await page.getByLabel('Papers').selectOption(['Plan', 'Deed']);
  await page.getByLabel('I confirm the information is correct').check();
  await expect(list(page)).toContainText('8 of 9 filled');
  await expect(list(page).getByRole('button', { name: /^Papers/ })).toContainText('Plan, Deed');

  await button(page, 'Save filled copy…').click();
  const fields = await savedFields(page);
  expect(fields.map(({ value }) => value)).toEqual([
    { type: 'text', text: 'Nusrat Jahan', option: null },
    { type: 'text', text: '1234567890', option: null },
    { type: 'text', text: 'House 12\nRoad 4', option: null },
    { type: 'button' },
    { type: 'text', text: '24/12/2026', option: null },
    expect.objectContaining({ type: 'text', option: expect.any(Number) }),
    expect.objectContaining({ type: 'list', options: [0, 1] }),
    { type: 'button' },
  ]);
  expect(fields[3].looks.map((/** @type {any} */ look) => look.isOn)).toEqual([true, false]);
  // The person goes on in the copy, where nothing is lost.
  await expect(page.getByLabel('Full name')).toHaveValue('Nusrat Jahan');
});

test('goes through all fields with the keyboard, also to another page', async ({ page }) => {
  await openIn(page, application);
  await page.getByLabel('Full name').focus();
  for (const name of ['National ID number', 'Address', 'Connection type: Domestic']) {
    await page.keyboard.press('Tab');
    await expect(page.getByLabel(name)).toBeFocused();
  }
  await page.keyboard.press('Space');
  await expect(page.getByLabel('Connection type: Domestic')).toBeChecked();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByLabel('Connection type: Commercial')).toBeChecked();
  await expect(page.getByLabel('Connection type: Commercial')).toBeFocused();
  for (const name of ['Preferred date', 'Pipe size', 'Papers', 'I confirm', 'Remarks']) {
    await page.keyboard.press('Tab');
    await expect(page.getByLabel(name)).toBeFocused();
  }
  await expect(page.getByLabel('Remarks')).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByLabel('I confirm')).toBeFocused();
  await expect(page.getByLabel('I confirm')).toBeInViewport({ ratio: 1 });
});

test('does not take letters that cannot be written', async ({ page }) => {
  await openIn(page, application);
  const name = page.getByLabel('Full name');
  await name.fill('Nusrat নু');
  await expect(name).toHaveValue('Nusrat ');
  await expect(page.locator('.form-field').getByRole('alert')).toContainText('ন');
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await name.press('End');
  await page.keyboard.type('J');
  await expect(name).toHaveValue('Nusrat J');
  await expect(name).not.toHaveAttribute('aria-invalid');
});

test('shows what is missing before it saves, or saves a draft', async ({ page }) => {
  await openIn(page, application);
  await page.getByLabel('Full name').fill('Nusrat');
  await expect(page.locator('.form-field.missing')).toHaveCount(0);
  await button(page, 'Save filled copy…').click();
  const alert = list(page).getByRole('alert');
  await expect(alert).toContainText('3 required fields are empty');
  await expect(page.getByLabel('National ID number')).toHaveAttribute('aria-invalid', 'true');
  expect((await nativeCalls(page)).some(({ command }) => command === 'save_document')).toBe(false);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await button(page, 'Shown: All fields').click();
  await page.getByRole('menuitem', { name: 'Required and empty' }).click();
  await expect(list(page).getByRole('listitem')).toHaveCount(3);
  await list(page)
    .getByRole('button', { name: /^National ID/ })
    .click();
  await expect(page.getByLabel('National ID number')).toBeFocused();
  await page.keyboard.type('1');
  await expect(list(page).getByRole('listitem')).toHaveCount(2);
  await expect(alert).toContainText('2 required fields are empty');

  await alert.getByRole('button', { name: 'Save draft anyway…' }).click();
  expect(await savedFields(page)).toHaveLength(2);
});

test('clears the form in one step, which can be undone', async ({ page }) => {
  await openIn(page, application);
  await page.getByLabel('Full name').fill('Nusrat');
  await page.getByLabel('Connection type: Domestic').check();
  await button(page, 'Clear form…').click();
  const dialog = page.getByRole('dialog', { name: 'Clear the form?' });
  await fadedIn(dialog);
  await dialog.getByRole('button', { name: 'Clear form' }).click();
  await expect(page.getByLabel('Full name')).toHaveValue('');
  await expect(page.getByLabel('Connection type: Domestic')).not.toBeChecked();
  await button(page, 'Undo').click();
  await expect(page.getByLabel('Full name')).toHaveValue('Nusrat');
  await expect(page.getByLabel('Connection type: Domestic')).toBeChecked();
});

test('shows on the page what was filled in when Forms is closed', async ({ page }) => {
  await openFiles(page, application);
  // At a zoom of its own the page keeps its size when the list goes, so that its ink can be compared.
  const zoom = page.getByRole('button', { name: /^Zoom,/ });
  await zoom.click();
  await page.getByRole('menuitem', { name: '100 %' }).click();
  await expect(zoom).toHaveText('100 %');
  const canvas = page.locator('.page[data-page-number="1"] canvas').first();
  const width = () =>
    canvas.evaluate((element) => Number(element.getAttribute('width')) / window.devicePixelRatio);
  await expect.poll(async () => Math.abs((await width()) - (595 * 96) / 72)).toBeLessThan(3);
  let empty = 0;
  const isSteady = async () => {
    const before = empty;
    empty = await inkOn(page, 1);
    return empty > 0 && empty === before;
  };
  await expect.poll(isSteady).toBe(true);

  await page
    .getByRole('navigation', { name: 'Tools' })
    .getByRole('button', { name: 'Fill forms' })
    .click();
  await page.getByLabel('Address').fill('House 12, Road 4, Ward 7, Riverside');
  await button(page, 'Close Forms').click();
  await expect(page.locator('.form-field')).toHaveCount(0);
  await expect(list(page)).toBeHidden();
  await expect.poll(() => inkOn(page, 1)).toBeGreaterThan(empty + 100);
  await page.keyboard.press('Control+z');
  await expect.poll(() => inkOn(page, 1)).toBe(empty);
});

test('shows what a file holds without a picture of it, on the page and on paper', async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.print = () => {};
  });
  await page.reload();
  // The same file without the words "Half an inch" and "Office" in its fields.
  const text = application.bytes.toString('latin1');
  const empty = text.replace('/V (h)', '      ').replace('/V (Office)', '           ');
  expect(empty).toHaveLength(text.length);
  /** @type {{ shown: number, paper: number }[]} */
  const ink = [];
  for (const file of [
    { name: 'Empty.pdf', bytes: Buffer.from(empty, 'latin1') },
    { name: 'Filled.pdf', bytes: application.bytes },
  ]) {
    await openFiles(page, file);
    let shown = 0;
    const isSteady = async () => {
      const before = shown;
      shown = await inkOn(page, 1);
      return shown > 0 && shown === before;
    };
    await expect.poll(isSteady, { intervals: [500] }).toBe(true);
    await page.keyboard.press('Control+p');
    await page.getByRole('button', { name: /^Print \d/ }).click();
    const sheet = page.locator('#print-pages img').first();
    await expect(sheet).toBeAttached();
    const paper = await sheet.evaluate(inkOfImage);
    ink.push({ shown, paper });
    await page.keyboard.press('Escape');
  }
  expect(ink[1]?.shown).toBeGreaterThan((ink[0]?.shown ?? 0) + 100);
  expect(ink[1]?.paper).toBeGreaterThan((ink[0]?.paper ?? 0) + 500);
});

test('can hide the colour of the fields and the list', async ({ page }) => {
  await openIn(page, application);
  const highlight = button(page, 'Highlight fields');
  await expect(highlight).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.form-field.highlighted').first()).toBeVisible();
  await highlight.click();
  await expect(page.locator('.form-field.highlighted')).toHaveCount(0);
  await button(page, 'Show the fields').click();
  await expect(list(page)).toBeHidden();
  await button(page, 'Show the fields').click();
  await expect(list(page)).toBeVisible();
});

test('says why a form cannot be filled in', async ({ page }) => {
  await openIn(page, { name: 'Report.pdf', bytes: numberedPdf(1) });
  await expect(list(page)).toContainText('No fields to fill in');
  await expect(button(page, 'Save filled copy…')).toHaveAttribute('aria-disabled', 'true');

  await openFiles(page, { name: 'Locked.pdf', bytes: read('application-locked.pdf') });
  await expect(list(page)).toContainText('This file does not allow filling in its form');
  await expect(list(page).getByRole('button', { name: /^Full name/ })).toBeDisabled();
  await expect(page.locator('.form-field')).toHaveCount(0);

  await openFiles(page, { name: 'Xfa.pdf', bytes: read('xfa.pdf') });
  await expect(list(page)).toContainText('This form cannot be filled in here');
});

test('starts with what is in the file, and says that it runs no scripts', async ({ page }) => {
  await openIn(page, { name: 'Filled.pdf', bytes: read('form.pdf') });
  await expect(list(page)).toContainText('2 of 2 filled');
  await expect(page.getByRole('textbox', { name: 'name' })).toHaveValue('Filled in name');
  await expect(list(page)).toContainText('This form has scripts');
});

test('fits in the smallest window and in the dark theme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 960, height: 600 });
  await openIn(page, application);
  await expect(button(page, 'Close Forms')).toBeInViewport({ ratio: 1 });
  await expect(button(page, 'Save filled copy…')).toBeInViewport({ ratio: 1 });
  await page.getByLabel('Full name').fill('Nusrat');
  await expect(page.getByLabel('Full name')).toBeInViewport({ ratio: 1 });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
