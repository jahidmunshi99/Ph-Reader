/**
 * @file The Organize workspace: moving, turning, adding, removing and extracting pages, and combining
 * and splitting files. The native side is a stand-in here; what it writes into files is tested in
 * `src-tauri/tests/pages.rs`.
 */
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { makePdf } from '../pdf-builder.js';
import { fadedIn } from './fade.js';
import { chooseFiles, nativeCalls, openApp, openFiles, pretendNative } from './native-mock.js';
import { drag, settledBox } from './pointer.js';

/** @typedef {import('@playwright/test').Page} Page */

const make = (/** @type {string} */ name, /** @type {number} */ count, more = {}) => ({
  name: `${name}.pdf`,
  bytes: makePdf({
    pages: Array.from({ length: count }, (_, index) => ({
      lines: [`${name} ${index + 1}`, 'and more words'],
    })),
    ...more,
  }),
});
const outline = [
  { title: 'Opening', page: 1 },
  { title: 'Middle', page: 3, children: [{ title: 'Detail', page: 4 }] },
];
const report = make('Report', 5, { outline });
const letter = make('Letter', 3);

const pane = (/** @type {Page} */ page) => page.getByRole('listbox', { name: 'Pages' });
const option = (/** @type {Page} */ page, /** @type {number} */ position) =>
  pane(page).getByRole('option', { name: `Page ${position}`, exact: true });
const tool = (/** @type {Page} */ page, /** @type {string} */ name) =>
  page.getByRole('toolbar', { name: 'Page tools' }).getByRole('button', { name, exact: true });
const tab = (/** @type {Page} */ page, /** @type {string} */ name) =>
  page.getByRole('toolbar', { name: 'Open tabs' }).getByRole('button', { name, exact: true });
const header = (/** @type {Page} */ page) => page.getByRole('complementary', { name: 'Pages' });

/**
 * Reads the first line of the page at each position. Pages that are not near are shown first.
 *
 * @param {Page} page The page.
 * @param {...string} expected What the pages should say.
 */
async function expectPages(page, ...expected) {
  await expect(pane(page).getByRole('option')).toHaveCount(expected.length);
  for (const [index, words] of expected.entries()) {
    const shown = page.locator(`.page[data-page-number="${index + 1}"]`);
    // The pages are made again after a change.
    await expect(() => shown.scrollIntoViewIfNeeded({ timeout: 1000 })).toPass();
    await expect(shown.locator('canvas')).toBeVisible();
    if (words) await expect(shown.locator('.textLayer span').first()).toHaveText(words);
    else await expect(shown.locator('.textLayer span')).toHaveCount(0);
  }
}

/**
 * Finds the last call of a native command.
 *
 * @param {Page} page The page.
 * @param {string} name The command.
 * @returns {Promise<any>} What it was given.
 */
async function lastCall(page, name) {
  const find = async () =>
    (await nativeCalls(page)).findLast(({ command }) => command === name)?.args;
  await expect.poll(find).toBeTruthy();
  return find();
}

/**
 * Saves a copy and gives the changes that were sent.
 *
 * @param {Page} page The page.
 * @returns {Promise<any>} The changes.
 */
async function savedChanges(page) {
  await page.keyboard.press('Control+Shift+S');
  return (await lastCall(page, 'save_document')).changes;
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await pretendNative(page, { os: 'windows', arch: 'x86_64' });
  await openApp(page);
  await openFiles(page, report);
  await expect(page.locator('.textLayer span').first()).toBeVisible();
  await page.keyboard.press('Control+5');
  await expect(option(page, 5)).toBeVisible();
});

test('chooses pages with the mouse and the keyboard', async ({ page }) => {
  await expect(header(page)).toContainText('None selected · the tools use page 1');
  await option(page, 2).click();
  await option(page, 4).click({ modifiers: ['Shift'] });
  await expect(header(page)).toContainText('3 selected · pages 2–4');
  await option(page, 3).click({ modifiers: ['Control'] });
  await expect(header(page)).toContainText('2 selected · pages 2, 4');
  await expect(option(page, 4)).toHaveAttribute('aria-selected', 'true');

  await page.keyboard.press('Home');
  await expect(option(page, 1)).toBeFocused();
  await page.keyboard.press('Shift+ArrowDown');
  await expect(header(page)).toContainText('2 selected · pages 1–2');
  await page.keyboard.press('Control+ArrowDown');
  await page.keyboard.press('Control+ArrowDown');
  await page.keyboard.press('Control+Space');
  await expect(header(page)).toContainText('3 selected · pages 1–2, 4');
  await page.keyboard.press('Control+a');
  await expect(header(page)).toContainText('5 selected');
  await expect(tool(page, 'Delete pages')).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('Escape');
  await expect(header(page)).toContainText('None selected');

  await page.getByRole('button', { name: 'Choose pages' }).click();
  await page.getByRole('menuitem', { name: 'Even pages' }).click();
  await expect(header(page)).toContainText('2 selected · pages 2, 4');
});

test('moves pages with the keyboard, and undoes it', async ({ page }) => {
  await option(page, 2).click();
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Alt+ArrowUp');
  await expect(page.getByRole('status').filter({ hasText: 'Moved. Now page 1–2' })).toHaveCount(1);
  await expect(option(page, 2)).toBeFocused();
  await expect(header(page)).toContainText('2 selected · pages 1–2');
  await expectPages(page, 'Report 2', 'Report 3', 'Report 1', 'Report 4', 'Report 5');
  const { order, added, files } = await savedChanges(page);
  expect(order.map((/** @type {any} */ item) => item.page)).toEqual([2, 3, 1, 4, 5]);
  expect([added, files]).toEqual([[], []]);

  await page.keyboard.press('Control+z');
  await expectPages(page, 'Report 1', 'Report 2', 'Report 3', 'Report 4', 'Report 5');
  expect((await savedChanges(page)).order).toBeNull();
});

test('moves pages with the mouse', async ({ page }) => {
  await option(page, 1).click();
  await option(page, 2).click({ modifiers: ['Control'] });
  const from = await settledBox(option(page, 2));
  const to = await settledBox(option(page, 3));
  await drag(page, [from.x + 40, from.y + 60], [to.x + 40, to.y + to.height - 20]);
  await expectPages(page, 'Report 3', 'Report 1', 'Report 2', 'Report 4', 'Report 5');
});

test('drops pages where the mouse is, also when nothing was drawn in between', async ({ page }) => {
  await option(page, 1).click();
  const from = await settledBox(option(page, 1));
  const to = await settledBox(option(page, 3));
  await pane(page).evaluate(
    (list, { x, start, end }) => {
      // Only a real pointer can be captured.
      list.setPointerCapture = () => {};
      const first = list.querySelector('[data-position="1"]');
      for (const [type, y] of /** @type {[string, number][]} */ ([
        ['pointerdown', start],
        ['pointermove', start + 10],
        ['pointermove', end],
        ['pointerup', end],
      ])) {
        const place = { clientX: x, clientY: y, button: 0, pointerType: 'mouse' };
        first?.dispatchEvent(new PointerEvent(type, { ...place, bubbles: true }));
      }
    },
    { x: from.x + 40, start: from.y + 60, end: to.y + to.height - 20 },
  );
  await expectPages(page, 'Report 2', 'Report 3', 'Report 1', 'Report 4', 'Report 5');
});

test('turns pages', async ({ page }) => {
  await option(page, 2).click();
  await tool(page, 'Rotate pages right').click();
  await expect
    .poll(async () => {
      const box = await page.locator('.page[data-page-number="2"]').boundingBox();
      return box && box.width > box.height;
    })
    .toBe(true);
  await tool(page, 'Rotate pages left').click();
  await tool(page, 'Rotate pages left').click();
  const { order } = await savedChanges(page);
  expect(order[1]).toEqual({ page: 2, turns: 3 });
  await expectPages(page, 'Report 1', 'Report 2', 'Report 3', 'Report 4', 'Report 5');
});

test('removes pages, but never the last one', async ({ page }) => {
  await option(page, 1).click();
  await option(page, 4).click({ modifiers: ['Shift'] });
  await page.keyboard.press('Delete');
  await expectPages(page, 'Report 5');
  await expect(option(page, 1)).toBeFocused();
  await expect(tool(page, 'Delete pages')).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('Delete');
  await expect(pane(page).getByRole('option')).toHaveCount(1);
  await page.keyboard.press('Control+z');
  await expectPages(page, 'Report 1', 'Report 2', 'Report 3', 'Report 4', 'Report 5');
});

test('inserts empty pages and pages of another file', async ({ page }) => {
  await option(page, 1).click();
  await tool(page, 'Insert').click();
  await page.getByRole('menuitem', { name: 'Blank page' }).click();
  await expect(header(page)).toContainText('1 selected · page 2');
  await expectPages(page, 'Report 1', '', 'Report 2', 'Report 3', 'Report 4', 'Report 5');

  await chooseFiles(page, [letter]);
  await option(page, 2).click();
  await tool(page, 'Insert').click();
  await page.getByRole('menuitem', { name: 'From a file…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Insert pages from Letter.pdf' });
  await expect(dialog.getByRole('radio', { name: 'After page 2' })).toBeChecked();
  const range = dialog.getByRole('textbox', { name: 'Pages to take from the file' });
  await expect(range).toHaveValue('1–3');
  await range.fill('9');
  await expect(dialog).toContainText('Type pages from 1 to 3');
  await range.fill('2-3');
  await dialog.getByRole('button', { name: 'Insert 2 pages' }).click();
  await expect(header(page)).toContainText('2 selected · pages 3–4');
  await expectPages(page, 'Report 1', '', 'Letter 2', 'Letter 3', 'Report 2', 'Report 3', 'Report 4', 'Report 5'); // prettier-ignore

  const { order, added, files } = await savedChanges(page);
  expect(order.map((/** @type {any} */ item) => item.page)).toEqual([1, 6, 7, 8, 2, 3, 4, 5]);
  expect(added).toEqual([
    { type: 'blank', width: 595, height: 842 },
    { type: 'page', file: 0, page: 2 },
    { type: 'page', file: 0, page: 3 },
  ]);
  expect(files).toEqual([{ document: expect.any(Number), password: null }]);
});

test('inserts pages of a file before the chosen ones', async ({ page }) => {
  await chooseFiles(page, [letter]);
  await option(page, 2).click();
  await option(page, 3).click({ modifiers: ['Shift'] });
  await tool(page, 'Insert').click();
  await page.getByRole('menuitem', { name: 'From a file…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Insert pages from Letter.pdf' });
  await expect(dialog.getByRole('radio', { name: 'After page 3' })).toBeChecked();
  await dialog.getByText('Before page 2', { exact: true }).click();
  await dialog.getByRole('button', { name: 'Insert 3 pages' }).click();
  await expectPages(page, 'Report 1', 'Letter 1', 'Letter 2', 'Letter 3', 'Report 2', 'Report 3', 'Report 4', 'Report 5'); // prettier-ignore
});

test('has a menu for the right mouse button on a page', async ({ page }) => {
  const item = (/** @type {string} */ name) => page.getByRole('menuitem', { name });
  await option(page, 1).click();
  await option(page, 3).click({ button: 'right' });
  await expect(page.getByRole('menu', { name: 'Page 3' })).toBeVisible();
  await expect(header(page)).toContainText('1 selected · page 3');
  await item('Duplicate').click();
  await expectPages(page, 'Report 1', 'Report 2', 'Report 3', 'Report 3', 'Report 4', 'Report 5');

  await option(page, 1).click({ button: 'right' });
  await item('Insert').click();
  await item('Blank page').click();
  await expect(header(page)).toContainText('1 selected · page 2');
  await option(page, 2).click({ button: 'right' });
  await item('Delete').click();
  await expect(pane(page).getByRole('option')).toHaveCount(6);

  // A menu on a page that is chosen keeps the others that are chosen.
  await option(page, 5).click();
  await option(page, 6).click({ modifiers: ['Shift'] });
  await option(page, 6).click({ button: 'right' });
  await expect(page.getByRole('menu', { name: 'Pages 5–6' })).toBeVisible();
  await item('Rotate').click();
  await item('Right').click();
  const { order } = await savedChanges(page);
  expect(order.map((/** @type {any} */ { turns }) => turns)).toEqual([0, 0, 0, 0, 1, 1]);

  // With the keyboard, and what cannot be done says why.
  await pane(page).press('Control+a');
  await page.keyboard.press('Shift+F10');
  await expect(item('Delete')).toContainText('A document needs at least one page');
  await expect(item('Delete')).toHaveAttribute('aria-disabled', 'true');
  await expect(item('Insert')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(item('From a file…')).toBeFocused();
  await fadedIn(page.getByRole('menu').last());
  const { violations } = await new AxeBuilder({ page }).include('[role="menu"]').analyze();
  expect(violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(1);
  await expect(item('Insert')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
});

test('replaces pages, and lets go of a file that is not used', async ({ page }) => {
  await chooseFiles(page, [letter]);
  await option(page, 2).click();
  await option(page, 3).click({ modifiers: ['Shift'] });
  await tool(page, 'Replace pages…').click();
  const dialog = page.getByRole('dialog', { name: 'Replace pages with Letter.pdf' });
  await expect(dialog).toContainText('They take the place of pages 2–3.');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await lastCall(page, 'close_document');

  await tool(page, 'Replace pages…').click();
  await dialog.getByRole('button', { name: 'Replace with 3 pages' }).click();
  await expectPages(page, 'Report 1', 'Letter 1', 'Letter 2', 'Letter 3', 'Report 4', 'Report 5');
});

test('keeps comments, search and headings with their pages', async ({ page }) => {
  await page.keyboard.press('Control+f');
  await page.keyboard.type('Report 3');
  await expect(page.getByText('1 match on 1 page')).toBeVisible();
  await page.keyboard.press('Escape');

  await page.keyboard.press('Control+3');
  await page.locator('.page[data-page-number="1"]').scrollIntoViewIfNeeded();
  await page.keyboard.press('Control+Shift+N');
  await page.locator('.page[data-page-number="1"]').click({ position: { x: 200, y: 200 } });
  await page.keyboard.type('Look here');
  await page.keyboard.press('Control+Enter');
  await expect(page.getByRole('complementary', { name: 'Comments' })).toContainText('p. 1');

  await page.keyboard.press('Control+5');
  await option(page, 1).click();
  await page.keyboard.press('Alt+ArrowDown');
  await expect(option(page, 2)).toHaveAttribute('aria-selected', 'true');
  await option(page, 4).click();
  await page.keyboard.press('Delete');
  await page.keyboard.press('Control+3');
  await expect(page.getByRole('complementary', { name: 'Comments' })).toContainText('p. 2');
  // The pages are drawn anew after a change of their order.
  await expect(() =>
    page.locator('.page[data-page-number="2"]').scrollIntoViewIfNeeded({ timeout: 1000 }),
  ).toPass();
  await expect(page.locator('.page[data-page-number="2"] .mark-layer svg > *')).not.toHaveCount(0);

  await page.keyboard.press('Control+f');
  await expect(page.getByText('1 match on 1 page')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+2');
  await page.keyboard.press('Control+g');
  await page.keyboard.type('Opening');
  await expect(page.getByRole('option', { selected: true })).toHaveText('Opening2');
});

test('extracts pages into a new file, which is opened', async ({ page }) => {
  await option(page, 2).click();
  await option(page, 3).click({ modifiers: ['Shift'] });
  await tool(page, 'Extract pages…').click();
  await expect(tab(page, 'Report p. 2–3.pdf')).toHaveAttribute('aria-current', 'page');
  const { sources, name } = await lastCall(page, 'collect_pages');
  expect(name).toBe('Report p. 2–3.pdf');
  expect(sources).toHaveLength(1);
  expect(sources[0].pages).toEqual([2, 3]);
});

test('says why a new file was not made', async ({ page }) => {
  await page.evaluate(() => {
    /** @type {any} */ (window).nativeCommands.collect_pages = () => {
      throw { code: 'FILE_NOT_SAVED', message: 'full' };
    };
  });
  await tool(page, 'Extract pages…').click();
  await expect(page.getByRole('alert')).toContainText('That did not work');
});

test('combines files', async ({ page }) => {
  await tool(page, 'Combine files…').click();
  const dialog = page.getByRole('dialog', { name: 'Combine files' });
  await expect(dialog.getByRole('listitem')).toHaveCount(1);
  await chooseFiles(page, [letter]);
  await dialog.getByRole('button', { name: 'Add files…' }).click();
  await expect(dialog.getByRole('listitem')).toHaveCount(2);
  await expect(dialog.getByRole('button', { name: 'Combine (8 pages)' })).toBeVisible();

  const range = dialog.getByRole('textbox', { name: 'Page range of Letter.pdf' });
  await range.fill('9');
  await expect(dialog).toContainText('1 to 3, such as');
  await expect(dialog.getByRole('button', { name: 'Combine', exact: true })).toHaveCount(0);
  await range.fill('1, 3');
  await range.press('Alt+ArrowUp');
  await expect(dialog.getByRole('listitem').first()).toContainText('Letter.pdf');
  await expect(range).toBeFocused();
  await dialog.getByText('Keep bookmarks from each file').click();
  await expect(
    dialog.getByRole('checkbox', { name: 'Keep bookmarks from each file' }),
  ).not.toBeChecked();
  await fadedIn(dialog);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await dialog.getByRole('button', { name: 'Combine (7 pages)' }).click();
  await expect(dialog).toHaveCount(0);

  const { sources, keepsBookmarks, name } = await lastCall(page, 'collect_pages');
  expect(sources.map((/** @type {any} */ item) => [item.title, item.pages])).toEqual([
    ['Letter', [1, 3]],
    ['Report', [1, 2, 3, 4, 5]],
  ]);
  expect(keepsBookmarks).toBe(false);
  expect(name).toMatch(/^Combined-\d{4}-\d\d-\d\d\.pdf$/);
  await expect(tab(page, name)).toHaveAttribute('aria-current', 'page');
});

test('combines without an open document', async ({ page }) => {
  await page.keyboard.press('Control+w');
  await page.keyboard.press('Control+5');
  await page.getByRole('main').getByRole('button', { name: 'Combine files…' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Combine files' });
  await expect(dialog).toContainText('No files yet');
  await expect(dialog.getByRole('button', { name: 'Combine', exact: true })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('splits a file in every way', async ({ page }) => {
  await tool(page, 'Split file…').click();
  const dialog = page.getByRole('dialog', { name: 'Split Report.pdf' });
  await dialog.getByRole('textbox', { name: 'Ranges (one file per range)' }).fill('1–2, 4-end');
  await expect(dialog).toContainText('Result: 2 files');
  await expect(dialog).toContainText('Report part 2.pdf');
  await fadedIn(dialog);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await dialog.getByRole('tab', { name: 'Every N pages' }).click();
  await expect(dialog).toContainText('Result: 2 files');
  await dialog.getByRole('tab', { name: 'By top-level bookmarks' }).click();
  await expect(dialog.getByRole('listitem')).toHaveText([
    /Report part 1\.pdf.*Pages 1–2 · 2 pages · Opening/,
    /Report part 2\.pdf.*Pages 3–5 · 3 pages · Middle/,
  ]);
  await dialog.getByRole('tab', { name: 'By file size' }).click();
  await expect(dialog.getByRole('listitem')).toHaveCount(2);
  expect((await lastCall(page, 'divide_document')).limit).toBe(5_000_000);

  await dialog.getByRole('tab', { name: 'By top-level bookmarks' }).click();
  await dialog.getByRole('button', { name: /^Save to/ }).click();
  await expect(dialog.getByRole('button', { name: 'Save to Reports' })).toBeVisible();
  await dialog.getByRole('textbox', { name: 'File names' }).fill('{n} of {name}');
  await dialog.getByRole('button', { name: 'Split into 2 files' }).click();
  const done = page.getByRole('dialog', { name: '2 files are in the folder Reports' });
  await expect(done).toContainText('2 of Report.pdf');
  const { parts } = await lastCall(page, 'split_document');
  expect(parts).toEqual([
    { name: '1 of Report.pdf', pages: [1, 2] },
    { name: '2 of Report.pdf', pages: [3, 4, 5] },
  ]);
});

test('warns when pages lose the password of their file', async ({ page }) => {
  const secret = {
    name: 'Secret.pdf',
    bytes: readFileSync('tests/fixtures/password-is-open-sesame.pdf'),
  };
  const dialog = page.getByRole('dialog');
  await chooseFiles(page, [secret]);
  await tool(page, 'Insert').click();
  await page.getByRole('menuitem', { name: 'From a file…' }).click();
  await dialog.getByLabel('Password', { exact: true }).fill('open sesame');
  await dialog.getByRole('button', { name: 'Unlock' }).click();
  await expect(dialog).toContainText('Secret.pdf is password-protected, your document is not');
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  await openFiles(page, secret);
  await dialog.getByLabel('Password', { exact: true }).fill('open sesame');
  await page.keyboard.press('Enter');
  await expect(page.getByText('New files from these pages have no password')).toBeVisible();
  await tool(page, 'Split file…').click();
  await expect(dialog).toContainText('The new files will not be protected');
  await fadedIn(dialog);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('warns about a signed file, and passes the accessibility check', async ({ page }) => {
  await page.evaluate(() => {
    /** @type {any} */ (window).nativeReadings['Letter.pdf'] = { marks: [], isSigned: true };
  });
  await openFiles(page, letter);
  await expect(page.getByText('This file is signed')).toBeVisible();
  await option(page, 2).click();
  await expect(option(page, 2).locator('img')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.setViewportSize({ width: 960, height: 600 });
  await expect(tool(page, 'Split file…')).toBeInViewport();
});
