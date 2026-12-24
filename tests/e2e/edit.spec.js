/**
 * @file The Edit workspace: new text, images, shapes and overlays. The native side is a stand-in here;
 * what it writes into files is tested in `src-tauri/tests/marks.rs`.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { makePdf } from '../pdf-builder.js';
import { nativeCalls, openApp, openFiles, pretendNative } from './native-mock.js';
import { drag, settledBox } from './pointer.js';

/** @typedef {import('@playwright/test').Page} Page */

const lines = Array.from({ length: 20 }, (_, index) => `Line ${index + 1} of the annual report.`);
const report = {
  name: 'Report.pdf',
  bytes: makePdf({ pages: [{ lines }, { lines, rotate: 90 }] }),
};

const tools = (/** @type {Page} */ page) => page.getByRole('toolbar', { name: 'Edit tools' });
const placeDialog = (/** @type {Page} */ page) =>
  page.getByRole('dialog', { name: 'Size and position' });

/**
 * Opens the place and size of the chosen object.
 *
 * @param {Page} page The page.
 */
const openPlace = async (page) => {
  await tools(page).getByRole('button', { name: 'Size and position' }).click();
  await expect(placeDialog(page)).toBeVisible();
};

/**
 * Chooses a colour in the toolbar.
 *
 * @param {Page} page The page.
 * @param {string} name What it is for.
 * @param {string} color The colour.
 */
const chooseColor = async (page, name, color) => {
  await tools(page)
    .getByRole('button', { name: new RegExp(`^${name}:`) })
    .click();
  await page.getByRole('radio', { name: color, exact: true }).click();
};

const frame = (/** @type {Page} */ page, /** @type {string} */ kind) =>
  page.getByRole('group', { name: new RegExp(`^${kind} on page`) });

/**
 * Finds a free place on the first page.
 *
 * @param {Page} page The page.
 * @param {number} x Pixels from the left side of the first line.
 * @param {number} y Pixels below the first line.
 * @returns {Promise<[number, number]>} The place in the window.
 */
async function place(page, x, y) {
  const words = page.locator('.textLayer span', { hasText: 'Line 1 of' }).first();
  const box = await settledBox(words);
  return [box.x + x, box.y + y];
}

/**
 * Saves a copy and gives the changes that were sent.
 *
 * @param {Page} page The page.
 * @returns {Promise<any>} The changes.
 */
async function savedChanges(page) {
  await page.keyboard.press('Control+Shift+S');
  const saving = async () =>
    (await nativeCalls(page)).findLast(({ command }) => command === 'save_document')?.args;
  await expect.poll(saving).toBeTruthy();
  return (await saving()).changes;
}

/**
 * Draws a shape on the first page. It is chosen afterwards.
 *
 * @param {Page} page The page.
 * @param {string} name The shape.
 * @param {number} y Pixels below the first line.
 */
async function drawShape(page, name, y) {
  await tools(page).getByRole('button', { name: 'Shape' }).click();
  await page.getByRole('menuitem', { name }).click();
  await drag(page, await place(page, 20, y), await place(page, 160, y + 70));
  await expect(frame(page, name)).toBeFocused();
}

/**
 * Sets the picture that the file dialog gives next.
 *
 * @param {Page} page The page.
 * @param {'png' | 'jpeg' | 'text'} kind What the file is.
 */
async function choosePicture(page, kind) {
  await page.evaluate(async (kind) => {
    const canvas = document.createElement('canvas');
    Object.assign(canvas, { width: 80, height: 40 });
    const context = canvas.getContext('2d');
    if (context) {
      context.fillStyle = '#1557b0';
      context.fillRect(0, 0, kind === 'png' ? 40 : 80, 40);
    }
    /** @type {Blob} */
    const blob =
      kind === 'text'
        ? new Blob(['no picture'])
        : await new Promise((resolve) => {
            canvas.toBlob((made) => resolve(made ?? new Blob()), `image/${kind}`);
          });
    const bytes = await blob.arrayBuffer();
    /** @type {any} */ (window).nativeCommands.pick_picture = () => bytes;
  }, kind);
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await pretendNative(page, { os: 'windows', arch: 'x86_64' });
  await openApp(page);
  await openFiles(page, report);
  await expect(page.locator('.textLayer span').first()).toBeVisible();
  await page.keyboard.press('Control+4');
  await expect(tools(page)).toBeVisible();
});

test('adds words, changes their look and keeps comments apart', async ({ page }) => {
  await tools(page).getByRole('button', { name: 'Add text' }).click();
  await page.mouse.click(...(await place(page, 260, 60)));
  await page.getByRole('textbox', { name: 'Words on the page' }).fill('Approved on Monday');
  await page.mouse.click(...(await place(page, 300, 500)));
  await expect(tools(page).getByRole('button', { name: 'Edit the words' })).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Properties' })).toHaveCount(0);

  await tools(page).getByRole('button', { name: 'Bold' }).click();
  await tools(page).getByRole('button', { name: /Font$/ }).click();
  await page.getByRole('option', { name: 'Times' }).click();
  await chooseColor(page, 'Colour', 'Red');
  await openPlace(page);
  await placeDialog(page).getByRole('textbox', { name: 'X' }).fill('100');
  await page.keyboard.press('Enter');
  await placeDialog(page).getByRole('textbox', { name: 'Y' }).fill('300');
  await page.keyboard.press('Tab');
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(placeDialog(page)).toBeHidden();

  // The object is no comment.
  await page.keyboard.press('Control+3');
  await expect(page.getByText('No comments yet')).toBeVisible();
  await page.keyboard.press('Control+4');

  const { operations, objects } = await savedChanges(page);
  expect(operations).toEqual([]);
  expect(objects).toHaveLength(1);
  expect(objects[0]).toMatchObject({
    kind: 'textBox',
    page: 1,
    lines: ['Approved on Monday'],
    font: 'serif',
    isBold: true,
    color: '#d92d20',
    fontSize: 14,
  });
  expect(objects[0].rect[0]).toBeCloseTo(100);
  expect(objects[0].rect[3]).toBeCloseTo(842 - 300);
});

test('words stay chosen after a click beside them, until the next click', async ({ page }) => {
  await tools(page).getByRole('button', { name: 'Add text' }).click();
  await drag(page, await place(page, 260, 40), await place(page, 480, 80));
  await page.getByRole('textbox', { name: 'Words on the page' }).fill('Approved');
  await page.mouse.click(...(await place(page, 300, 400)));
  await tools(page).getByRole('button', { name: 'Bold' }).click();
  await expect(page.locator('.objects text')).toHaveAttribute('font-weight', 'bold');
  await page.mouse.click(...(await place(page, 300, 400)));
  await expect(tools(page).getByRole('button', { name: 'Delete' })).toHaveCount(0);
});

test('fills shapes, puts one behind the other and undoes that', async ({ page }) => {
  await drawShape(page, 'Rectangle', 60);
  await chooseColor(page, 'Fill', 'Blue');
  await drawShape(page, 'Ellipse', 90);
  const forward = tools(page).getByRole('button', { name: 'Bring forward' });
  await expect(forward).toHaveAttribute('aria-disabled', 'true');
  await tools(page).getByRole('button', { name: 'Send back' }).click();
  await expect(forward).not.toHaveAttribute('aria-disabled');
  const kinds = async () => {
    const { objects } = await savedChanges(page);
    return objects.map((/** @type {{ kind: string }} */ { kind }) => kind);
  };
  expect(await kinds()).toEqual(['ellipse', 'rectangle']);
  // The first fill is remembered for the next shape.
  const { objects } = await savedChanges(page);
  expect(objects[0]).toMatchObject({ fill: '#a9d2ff', width: 2 });
  await page.keyboard.press('Control+z');
  await expect.poll(kinds).toEqual(['rectangle', 'ellipse']);
});

test('moves, resizes and removes an object with the keys', async ({ page }) => {
  await drawShape(page, 'Rectangle', 60);
  const shape = frame(page, 'Rectangle');
  const x = async () => (await savedChanges(page)).objects[0].rect[0];
  const before = await x();
  await page.keyboard.press('Shift+ArrowRight');
  await expect.poll(x).toBeCloseTo(before + 10, 1);
  await page.keyboard.press('ArrowLeft');
  await expect.poll(x).toBeCloseTo(before + 9, 1);
  await page.keyboard.press('Delete');
  await expect(shape).toHaveCount(0);
  await expect(tools(page).getByRole('button', { name: 'Delete' })).toHaveCount(0);
});

test('says that an overlay is not secure', async ({ page }) => {
  await tools(page).getByRole('button', { name: 'Overlay' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('An overlay only covers')).toBeVisible();
  await page.getByRole('region', { name: /^Pages of/ }).focus();
  await page.keyboard.press('Enter');
  await expect(frame(page, 'Overlay')).toBeFocused();
  await expect(page.getByText(/Never hide secrets with it/)).toBeVisible();
  const { objects } = await savedChanges(page);
  expect(objects[0]).toMatchObject({ kind: 'cover', color: '#ffffff', width: 0 });
});

test('adds a picture and keeps its shape', async ({ page }) => {
  for (const kind of /** @type {const} */ (['png', 'jpeg'])) {
    await choosePicture(page, kind);
    await tools(page).getByRole('button', { name: 'Add image…' }).click();
    await expect(frame(page, 'Image')).toBeFocused();
    await expect(page.locator('.objects image')).toHaveCount(kind === 'png' ? 1 : 2);
    await expect
      .poll(async () =>
        (await nativeCalls(page)).filter(({ command }) => command === 'add_picture'),
      )
      .toHaveLength(kind === 'png' ? 1 : 2);
  }
  await openPlace(page);
  const width = placeDialog(page).getByRole('textbox', { name: 'Width' });
  await expect(width).toHaveValue('60');
  await width.fill('120');
  await page.keyboard.press('Enter');
  await expect(placeDialog(page).getByRole('textbox', { name: 'Height' })).toHaveValue('60');
  const { objects } = await savedChanges(page);
  expect(new Set(objects.map((/** @type {{ image: string }} */ { image }) => image)).size).toBe(2);
});

test('says when a file is not a picture', async ({ page }) => {
  await choosePicture(page, 'text');
  await tools(page).getByRole('button', { name: 'Add image…' }).click();
  await expect(page.getByText('The image was not added')).toBeVisible();
  await page.getByRole('alert').getByRole('button', { name: 'Close' }).click();
  await expect(page.getByText('The image was not added')).toBeHidden();
});

test('stands upright on a page that is turned', async ({ page }) => {
  await page.getByRole('region', { name: /^Pages of/ }).focus();
  await page.keyboard.press('Control+g');
  await page.keyboard.type('2');
  await page.keyboard.press('Enter');
  await expect(page.locator('.page[data-page-number="2"] .textLayer span').first()).toBeVisible();
  await choosePicture(page, 'png');
  await tools(page).getByRole('button', { name: 'Add image…' }).click();
  const image = page.getByRole('group', { name: /^Image on page 2/ });
  await expect(image).toBeFocused();
  const box = await settledBox(image);
  expect(box.width / box.height).toBeCloseTo(2, 1);
  const { objects } = await savedChanges(page);
  const [left, bottom, right, top] = objects[0].rect;
  expect((top - bottom) / (right - left)).toBeCloseTo(2, 1);
});

test('the controls of an object fit in the smallest window', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 600 });
  await drawShape(page, 'Ellipse', 40);
  await drawShape(page, 'Rectangle', 60);
  await expect(tools(page).getByRole('button', { name: 'Send back' })).toBeHidden();
  await openPlace(page);
  await placeDialog(page).getByRole('button', { name: 'Send back' }).click();
  const { objects } = await savedChanges(page);
  expect(objects.map((/** @type {{ kind: string }} */ { kind }) => kind)).toEqual([
    'rectangle',
    'ellipse',
  ]);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
});

test('Delete in the bar gives the focus back to the pages', async ({ page }) => {
  await drawShape(page, 'Rectangle', 60);
  await tools(page).getByRole('button', { name: 'Delete' }).focus();
  await page.keyboard.press('Enter');
  await expect(frame(page, 'Rectangle')).toHaveCount(0);
  await expect(page.getByRole('region', { name: /^Pages of/ })).toBeFocused();
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await savedChanges(page)).objects.length).toBe(1);
});

test('the bar with a chosen object fits in every window', async ({ page }) => {
  await tools(page).getByRole('button', { name: 'Add text' }).click();
  await page.mouse.click(...(await place(page, 260, 60)));
  await page.getByRole('textbox', { name: 'Words on the page' }).fill('Approved');
  await page.mouse.click(...(await place(page, 300, 400)));
  await expect(tools(page).getByRole('button', { name: 'Edit the words' })).toBeVisible();
  const close = page.getByRole('button', { name: 'Close Edit' });
  for (const width of [960, 1119, 1120, 1279, 1280, 1440]) {
    await page.setViewportSize({ width, height: 720 });
    await expect(close, `${width} px`).toBeInViewport({ ratio: 1 });
    const hidden = await close.locator('..').evaluate((bar) => {
      const parts = [bar, ...bar.children];
      return Math.max(...parts.map((part) => part.scrollWidth - part.clientWidth));
    });
    expect(hidden, `${width} px`).toBeLessThanOrEqual(1);
  }
});

test('undo and save stand before the tools, and all of them fit', async ({ page }) => {
  await openApp(page);
  await openFiles(page, report);
  await page.keyboard.press('Control+4');
  await page.setViewportSize({ width: 960, height: 600 });
  await drawShape(page, 'Rectangle', 40);
  for (const [key, name] of /** @type {const} */ ([
    ['3', 'Review tools'],
    ['4', 'Edit tools'],
  ])) {
    await page.keyboard.press(`Control+${key}`);
    const row = page.getByRole('toolbar', { name }).locator('../..');
    await expect(row).toBeVisible();
    expect(await row.evaluate((row) => row.scrollWidth - row.clientWidth), name).toBe(0);
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  const bar = page.getByRole('toolbar', { name: 'Save and undo' });
  const button = (/** @type {string} */ name) => bar.getByRole('button', { name, exact: true });
  await button('Undo').click();
  await expect(button('Undo')).toHaveAttribute('aria-disabled', 'true');
  await expect(button('Save')).toHaveAttribute('aria-disabled', 'true');
  await button('Redo').click();
  await expect(button('Redo')).toHaveAttribute('aria-disabled', 'true');
  await button('Save').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  expect((await savedChanges(page)).objects).toHaveLength(1);
});
