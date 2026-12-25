/**
 * @file Duplicating and cropping pages, and putting headers, page numbers and watermarks on them. The
 * native side is a stand-in here; what it writes into files is tested in `src-tauri/tests/pages.rs`.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { makePdf } from '../pdf-builder.js';
import { choosePicture } from './choose-picture.js';
import { fadedIn } from './fade.js';
import { nativeCalls, openApp, openFiles, pretendNative } from './native-mock.js';
import { inkOn } from './page-ink.js';
import { drag, settledBox } from './pointer.js';

/** @typedef {import('@playwright/test').Page} Page */

const report = {
  name: 'Report.pdf',
  bytes: makePdf({
    pages: Array.from({ length: 5 }, (_, index) => ({
      lines: [`Report ${index + 1}`, 'and more words'],
      ...(index === 3 && { rotate: 90 }),
    })),
  }),
};

const option = (/** @type {Page} */ page, /** @type {number} */ position) =>
  page.getByRole('listbox', { name: 'Pages' }).locator(`[data-position="${position}"]`);
const tool = (/** @type {Page} */ page, /** @type {string} */ name) =>
  page.getByRole('toolbar', { name: 'Page tools' }).getByRole('button', { name, exact: true });
const bar = (/** @type {Page} */ page, /** @type {string} */ name) =>
  page.getByRole('group', { name, exact: true });
const sheet = (/** @type {Page} */ page, /** @type {number} */ position) =>
  page.locator(`.page[data-page-number="${position}"]`);

/**
 * Saves a copy and gives the changes that were sent.
 *
 * @param {Page} page The page.
 * @returns {Promise<any>} The changes.
 */
async function savedChanges(page) {
  const count = async () =>
    (await nativeCalls(page)).filter(({ command }) => command === 'save_document').length;
  const before = await count();
  await page.keyboard.press('Control+Shift+S');
  await expect.poll(count).toBe(before + 1);
  const calls = await nativeCalls(page);
  return /** @type {any} */ (calls.findLast(({ command }) => command === 'save_document')).args
    .changes;
}

/**
 * Takes one of the tools of the menu.
 *
 * @param {Page} page The page.
 * @param {string | RegExp} name Its name there.
 */
async function add(page, name) {
  await tool(page, 'Add to pages').click();
  await page.getByRole('menuitem', { name }).click();
}

/**
 * Checks that nothing on the screen is hard to use.
 *
 * @param {Page} page The page.
 * @param {string} [part] What to look at.
 */
async function expectAccessible(page, part = 'body') {
  expect((await new AxeBuilder({ page }).include(part).analyze()).violations).toEqual([]);
}

/**
 * Waits until something is in the picture of a page, or nothing. The picture is made again when the
 * pages change.
 *
 * @param {Page} page The page.
 * @param {number} position The page of the document.
 * @param {boolean} isThere Whether something should be there.
 */
async function expectInk(page, position, isThere) {
  await expect(async () => {
    expect((await inkOn(page, position)) > 0).toBe(isThere);
  }).toPass();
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

test('duplicates pages, and takes it back from the message', async ({ page }) => {
  await option(page, 2).click();
  await tool(page, 'Duplicate pages').click();
  const note = page.getByText('Page 2 was duplicated. The copy is page 3.');
  await expect(note.last()).toBeVisible();
  await expect(option(page, 3)).toHaveAccessibleName('Page 3 copy of 2');
  await expect(option(page, 3)).toHaveAttribute('aria-selected', 'true');
  await expect(sheet(page, 3).locator('.textLayer span').first()).toHaveText('Report 2');
  const { order, added } = await savedChanges(page);
  expect(order.map((/** @type {any} */ item) => item.page)).toEqual([1, 2, 6, 3, 4, 5]);
  expect(added).toEqual([{ type: 'copy', page: 2, without: [] }]);
  await expectAccessible(page);

  await page.getByRole('button', { name: 'Undo', exact: true }).last().click();
  await expect(page.getByRole('option')).toHaveCount(5);
  await expect(page.getByRole('button', { name: 'Close message' })).toHaveCount(0);
});

test('crops with the frame and with the fields', async ({ page }) => {
  await option(page, 1).click();
  await tool(page, 'Crop pages…').click();
  const crop = bar(page, 'Crop');
  await expect(page.getByText('Crop hides the edges.')).toBeVisible();
  await expect(tool(page, 'Crop pages…')).toHaveCount(0);
  await crop.getByRole('textbox', { name: 'Top' }).fill('20');
  await page.keyboard.press('Enter');
  const frame = page.locator('[data-crop-frame]');
  await expect(frame).toContainText('210 × 277 mm');

  const handle = await settledBox(frame.locator('[data-handle="1,0"]'));
  const whole = await settledBox(sheet(page, 1));
  const middle = /** @type {[number, number]} */ ([handle.x + 12, handle.y + 12]);
  await drag(page, middle, [middle[0] - whole.width / 4, middle[1]]);
  await expect(crop.getByRole('textbox', { name: 'Right' })).toHaveValue(/^5\d/);
  await expectAccessible(page);

  await crop.getByRole('button', { name: 'Crop page 1' }).click();
  await expect(page.getByText('Page 1 was cropped.').last()).toBeVisible();
  const { order } = await savedChanges(page);
  const [left, bottom, right, top] = order[0].crop;
  expect([left, bottom]).toEqual([0, 0]);
  expect(right).toBeGreaterThan(430);
  expect(right).toBeLessThan(460);
  expect(top).toBeCloseTo(842 - (20 * 72) / 25.4, 1);
  expect(order[1]).toEqual({ page: 2, turns: 0 });
  await expect(async () => {
    const box = await settledBox(sheet(page, 1));
    expect(box.width / box.height).toBeCloseTo(right / top, 1);
  }).toPass();

  // The next time it begins with what is cut off, on the whole page.
  await tool(page, 'Crop pages…').click();
  await expect(crop.getByRole('textbox', { name: 'Top' })).toHaveValue('20');
  await crop.getByRole('button', { name: 'Reset' }).click();
  await crop.getByRole('button', { name: 'Crop page 1' }).click();
  await expect(crop).toHaveCount(0);
  const box = await settledBox(sheet(page, 1));
  expect(box.width / box.height).toBeCloseTo(595 / 842, 1);
});

test('crops around the content, on a turned page too, and can be cancelled', async ({ page }) => {
  await option(page, 4).click();
  await tool(page, 'Crop pages…').click();
  const crop = bar(page, 'Crop');
  await crop.getByRole('button', { name: 'Fit to content' }).click();
  await expect(crop.getByRole('textbox', { name: 'Right' })).not.toHaveValue('0');
  const page4 = await settledBox(sheet(page, 4));
  const frame = await settledBox(page.locator('[data-crop-frame]'));
  const words = await settledBox(sheet(page, 4).locator('.textLayer span').first());
  expect(frame.x).toBeLessThan(words.x);
  expect(frame.x + frame.width).toBeGreaterThan(words.x + words.width);
  expect(frame.height * frame.width).toBeLessThan((page4.width * page4.height) / 2);

  await page.keyboard.press('Escape');
  await expect(crop).toHaveCount(0);
  await expect(tool(page, 'Crop pages…')).toBeVisible();
  expect((await savedChanges(page)).order).toBeNull();
});

test('writes a header and footer, changes it and removes it', async ({ page }) => {
  await add(page, 'Header and footer…');
  const header = bar(page, 'Header & footer');
  await expect(header.getByRole('button', { name: 'Add' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await page.getByRole('button', { name: 'Header, right' }).click();
  const place = page.getByRole('dialog', { name: 'Header, right' });
  await expect(place.getByRole('textbox')).toBeFocused();
  await place.getByRole('textbox').fill('Water office');
  await place.getByRole('button', { name: 'Page number', exact: true }).click();
  await expect(place.getByRole('textbox')).toHaveValue('Water office {page}');
  await expect(sheet(page, 1).locator('.objects [data-stamps] text')).toHaveText('Water office 1');
  await fadedIn(place);
  await expectAccessible(page);
  await page.keyboard.press('Escape');
  await expect(place).toHaveCount(0);
  await expect(header).toBeVisible();
  await page.getByRole('button', { name: 'Footer, left' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'File name' }).click();
  await page.keyboard.press('Escape');
  await header.getByText('Not on page 1').click();
  await expect(sheet(page, 1).locator('.objects [data-stamps]')).toHaveCount(0);
  await expect(option(page, 2).locator('[data-stamps] text')).toHaveText([
    'Water office 2',
    'Report',
  ]);
  await header.getByRole('button', { name: 'Add' }).click();
  await expect(page.getByText('The header and footer were added.').last()).toBeVisible();

  const { stamps } = await savedChanges(page);
  expect(stamps).toHaveLength(1);
  const [{ kind, settings, parts }] = stamps;
  expect(kind).toBe('header');
  expect(JSON.parse(settings)).toMatchObject({ file: 'Report', skipsFirst: true, pages: null });
  expect(parts.map((/** @type {any} */ { page, text }) => [page, text])).toEqual(
    [2, 3, 4, 5].flatMap((number) => [
      [number, `Water office ${number}`],
      [number, 'Report'],
    ]),
  );

  await add(page, /Header and footer….*In this file/);
  await expect(header.getByRole('button', { name: 'Change' })).toBeVisible();
  await page.getByRole('button', { name: 'Footer, left: Report' }).click();
  await page.getByRole('dialog').getByRole('textbox').fill('中');
  await expect(page.getByRole('dialog')).toContainText('中');
  await page.keyboard.press('Escape');
  await expect(header.getByRole('button', { name: 'Change' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await header.getByRole('button', { name: 'Cancel' }).click();
  await add(page, 'Remove header & footer');
  expect((await savedChanges(page)).stamps).toEqual([]);
  await tool(page, 'Add to pages').click();
  await expect(page.getByRole('menu').getByRole('menuitem')).toHaveCount(3);
});

test('adds a header with one press while its words are still open', async ({ page }) => {
  await add(page, 'Header and footer…');
  const header = bar(page, 'Header & footer');
  const place = page.getByRole('dialog', { name: 'Header, left' });
  await page.getByRole('button', { name: 'Header, left' }).click();
  await place.getByRole('textbox').fill('Water office');
  // A press on another place closes the words of this one.
  await fadedIn(place);
  await header.getByText('Not on page 1').click();
  await expect(place).toHaveCount(0);
  await expect(header.getByRole('checkbox', { name: 'Not on page 1' })).toBeChecked();
  await page.getByRole('button', { name: 'Header, left' }).click();
  await fadedIn(place);
  await header.getByRole('button', { name: 'Add' }).click();
  await expect(header).toHaveCount(0);
  await expect(place).toHaveCount(0);
  const { stamps } = await savedChanges(page);
  expect(stamps[0].parts).toHaveLength(4);
});

test('numbers the pages, also after they move', async ({ page }) => {
  await add(page, 'Page numbers…');
  const numbers = bar(page, 'Page numbers');
  await expect(page.getByText('Click a place on the page for the number')).toBeVisible();
  await numbers.getByRole('button', { name: /Looks like/ }).click();
  await page.getByRole('option', { name: '1 of 5', exact: true }).click();
  await numbers.getByRole('textbox', { name: 'Start at' }).fill('3');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Header, left' }).click();
  await expect(page.getByRole('button', { name: 'Header, left' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(sheet(page, 1).locator('.objects [data-stamps] text')).toHaveText('3 of 7');
  await expectAccessible(page);
  await numbers.getByRole('button', { name: 'Add' }).click();
  await option(page, 2).click();
  await page.keyboard.press('Alt+ArrowUp');
  const { stamps } = await savedChanges(page);
  expect(stamps[0].parts.map((/** @type {any} */ { page, text }) => `${page}: ${text}`)).toEqual([
    '2: 3 of 7',
    '1: 4 of 7',
    '3: 5 of 7',
    '4: 6 of 7',
    '5: 7 of 7',
  ]);
});

test('puts a watermark on chosen pages, with the mouse and the keyboard', async ({ page }) => {
  await option(page, 2).click();
  await add(page, 'Watermark…');
  const watermark = bar(page, 'Watermark');
  await watermark.getByRole('textbox', { name: 'Words' }).fill('SECRET');
  await watermark.getByRole('button', { name: /^All pages/ }).click();
  await page.getByRole('option', { name: 'Chosen page (2)' }).click();
  const drawn = sheet(page, 2).locator('.markers [data-stamps] text');
  await expect(drawn).toHaveText('SECRET');
  await expect(sheet(page, 1).locator('[data-stamps]')).toHaveCount(0);

  const frame = page.locator('[data-watermark-frame]');
  const center = async () => {
    const { x, y, width, height } = await settledBox(frame);
    return /** @type {[number, number]} */ ([x + width / 2, y + height / 2]);
  };
  const before = await center();
  await drag(page, before, [before[0] + 60, before[1] + 40]);
  const after = await center();
  expect(after[0] - before[0]).toBeCloseTo(60, -1);
  expect(after[1] - before[1]).toBeCloseTo(40, -1);
  // The words are where the frame is.
  const words = await settledBox(drawn);
  expect(words.x + words.width / 2).toBeCloseTo(after[0], -1);

  const turn = await settledBox(frame.locator('[data-handle="turn"]'));
  await drag(page, [turn.x + 12, turn.y + 12], [after[0], after[1] - 90]);
  await expect(watermark.getByRole('textbox', { name: 'Angle' })).toHaveValue('0');
  await expectAccessible(page);
  await frame.focus();
  await page.keyboard.press('Control+ArrowDown');
  await page.keyboard.press('ArrowLeft');
  await watermark.getByRole('button', { name: 'Add' }).click();

  const { stamps } = await savedChanges(page);
  const { width, angle, opacity, pages } = JSON.parse(stamps[0].settings);
  expect({ width, angle, opacity, pages }).toEqual({
    width: 0.79,
    angle: 0,
    opacity: 0.25,
    pages: [2],
  });
  expect(stamps[0].parts).toMatchObject([{ page: 2, text: 'SECRET', isBehind: true }]);
  await page.keyboard.press('Control+z');
  await expect(sheet(page, 2).locator('[data-stamps]')).toHaveCount(0);
});

test('uses a picture as a watermark', async ({ page }) => {
  await add(page, 'Watermark…');
  const watermark = bar(page, 'Watermark');
  await choosePicture(page, 'text');
  await watermark.getByRole('radio', { name: 'Picture' }).click();
  await expect(page.getByText('The file is not an image')).toBeVisible();
  await choosePicture(page, 'png');
  await watermark.getByRole('radio', { name: 'Picture' }).click();
  const drawn = sheet(page, 1).locator('.markers [data-stamps] image');
  await expect(drawn).toBeVisible();
  const [picture, whole] = [await settledBox(drawn), await settledBox(sheet(page, 1))];
  expect(picture.width / whole.width).toBeCloseTo(0.5, 1);
  expect(picture.width / picture.height).toBeCloseTo(2, 1);
  await watermark.getByRole('button', { name: /^Behind the text/ }).click();
  await page.getByRole('option', { name: 'In front of the text' }).click();
  await expect(sheet(page, 1).locator('.objects [data-stamps] image')).toBeVisible();
  await watermark.getByRole('button', { name: 'Add' }).click();
  const { parts, settings } = (await savedChanges(page)).stamps[0];
  expect(parts).toHaveLength(5);
  expect(parts[0]).toMatchObject({ text: '', isBehind: false });
  expect(parts[0].image).toBe(JSON.parse(settings).image);
});

for (const size of [960, 1279, 1280]) {
  test(`the bar of every tool fits at ${size} px`, async ({ page }) => {
    await page.setViewportSize({ width: size, height: 720 });
    for (const [name, title] of /** @type {const} */ ([
      ['Header and footer…', 'Header & footer'],
      ['Page numbers…', 'Page numbers'],
      ['Watermark…', 'Watermark'],
      ['Crop pages…', 'Crop'],
    ])) {
      if (title === 'Crop') await tool(page, name).click();
      else await add(page, name);
      const own = bar(page, title);
      if (title !== 'Crop') {
        // The longest words that this list has here.
        await own.getByRole('button', { name: /^All pages/ }).click();
        await page.getByRole('option', { name: 'Chosen page (1)' }).click();
      }
      await expect(own.getByRole('button').last()).toBeInViewport({ ratio: 1 });
      const hidden = await own.evaluate((element) => {
        const parts = [element, ...element.children];
        return Math.max(...parts.map((part) => part.scrollWidth - part.clientWidth));
      });
      expect(hidden, `${title}, ${size} px`).toBeLessThanOrEqual(1);
      await own.getByRole('button', { name: 'Cancel' }).click();
    }
  });
}

test('keeps every control in reach in a small window', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 600 });
  await expect(tool(page, 'Split file…')).toBeInViewport({ ratio: 1 });
  await tool(page, 'Crop pages…').click();
  await expect(bar(page, 'Crop').getByRole('button', { name: 'Crop page 1' })).toBeInViewport({
    ratio: 1,
  });
  await page.getByRole('button', { name: 'Margins' }).click();
  await page.getByRole('dialog').getByRole('textbox', { name: 'Left' }).fill('10');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-crop-frame]')).toContainText('200 × 297 mm');
  await page.keyboard.press('Escape');
  await bar(page, 'Crop').getByRole('button', { name: 'Cancel' }).click();

  for (const [name, title, more] of [
    ['Header and footer…', 'Header & footer', 'Text'],
    ['Page numbers…', 'Page numbers', 'More settings'],
    ['Watermark…', 'Watermark', 'Look'],
  ]) {
    await add(page, name ?? '');
    const own = bar(page, title ?? '');
    await expect(own.getByRole('button', { name: 'Add' })).toBeInViewport({ ratio: 1 });
    await own.getByRole('button', { name: more ?? '', exact: true }).click();
    await fadedIn(page.getByRole('dialog'));
    await expectAccessible(page, '[role=dialog]');
    await page.keyboard.press('Escape');
    await own.getByRole('button', { name: 'Cancel' }).click();
  }
});

test('changes what an earlier session added, also when pages move then', async ({ page }) => {
  const bytes = makePdf({
    pages: [{ layer: 'Page numbers', lines: ['1'] }, { lines: ['Second page'] }],
  });
  const layer = `${/(\d+) 0 obj\s*<< \/Type \/OCG/.exec(bytes.toString('latin1'))?.[1]}R`;
  await page.evaluate((/** @type {string} */ name) => {
    const settings = {
      kind: 'numbers',
      pages: null,
      skipsFirst: false,
      font: 'sans',
      size: 9,
      color: '#111418',
      marginX: 40,
      marginY: 30,
      format: 'word',
      start: 1,
      place: 4,
    };
    /** @type {any} */ (window).nativeReadings['Old.pdf'] = {
      stamps: [{ kind: 'numbers', settings: JSON.stringify(settings), layer: name }],
    };
  }, layer);
  await openFiles(page, { name: 'Old.pdf', bytes });
  await expect(page.getByRole('option')).toHaveCount(2);
  await expectInk(page, 1, true);
  await expect(page.locator('[data-stamps]')).toHaveCount(0);

  // The old number is hidden, and a new one is written.
  await option(page, 1).click();
  await page.keyboard.press('Alt+ArrowDown');
  await expect(sheet(page, 2).locator('[data-stamps] text')).toHaveText('Page 2');
  await expectInk(page, 2, false);
  const { stamps } = await savedChanges(page);
  expect(stamps[0].parts.map((/** @type {any} */ { page, text }) => [page, text])).toEqual([
    [2, 'Page 1'],
    [1, 'Page 2'],
  ]);

  await add(page, 'Remove page numbers');
  await expect(page.locator('[data-stamps]')).toHaveCount(0);
  await expectInk(page, 2, false);
  expect((await savedChanges(page)).stamps).toEqual([
    { kind: 'numbers', settings: null, parts: [] },
  ]);
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await expectInk(page, 1, true);
});
