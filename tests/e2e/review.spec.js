/**
 * @file The Review workspace: marks, comments, undo and saving. The native side is a stand-in here;
 * what it writes into files is tested in `src-tauri/tests/marks.rs`.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { makePdf, numberedPdf } from '../pdf-builder.js';
import { fadedIn } from './fade.js';
import { nativeCalls, openApp, openFiles, pretendNative } from './native-mock.js';
import { drag, settledBox } from './pointer.js';

/** @typedef {import('@playwright/test').Page} Page */

const lines = Array.from({ length: 20 }, (_, index) => `Line ${index + 1} of the annual report.`);
const report = {
  name: 'Report.pdf',
  bytes: makePdf({ pages: [{ lines }, { lines, rotate: 90 }] }),
};

const tools = (/** @type {Page} */ page) => page.getByRole('toolbar', { name: 'Review tools' });
const stream = (/** @type {Page} */ page) => page.getByRole('complementary', { name: 'Comments' });
const cards = (/** @type {Page} */ page) => stream(page).getByRole('article');
const line = (/** @type {Page} */ page, /** @type {number} */ number) =>
  page.locator('.textLayer span', { hasText: `Line ${number} of` }).first();

/**
 * Chooses the words of a line with the mouse.
 *
 * @param {Page} page The page.
 * @param {number} number The line.
 */
async function chooseLine(page, number) {
  const box = await settledBox(line(page, number));
  const y = box.y + box.height / 2;
  await drag(page, [box.x + 2, y], [box.x + box.width - 2, y]);
}

/**
 * Finds a free place on the first page.
 *
 * @param {Page} page The page.
 * @param {number} x Pixels from the left side of the first line.
 * @param {number} y Pixels below the first line.
 * @returns {Promise<[number, number]>} The place in the window.
 */
async function place(page, x, y) {
  const box = await settledBox(line(page, 1));
  return [box.x + x, box.y + y];
}

/**
 * Gives the changes that were sent to be saved last.
 *
 * @param {Page} page The page.
 * @returns {Promise<any>} The arguments of the call.
 */
async function lastSaving(page) {
  return (await nativeCalls(page)).findLast(({ command }) => command === 'save_document')?.args;
}

/**
 * Makes a rectangle on the first page. It is chosen afterwards.
 *
 * @param {Page} page The page.
 */
async function drawRectangle(page) {
  await tools(page).getByRole('button', { name: 'Shapes' }).click();
  await page.getByRole('menuitem', { name: 'Rectangle' }).click();
  await drag(page, await place(page, 20, 60), await place(page, 160, 130));
  await expect(cards(page)).toHaveCount(1);
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await pretendNative(page, { os: 'windows', arch: 'x86_64' });
  await openApp(page);
  await openFiles(page, report);
  await expect(line(page, 1)).toBeVisible();
  await page.keyboard.press('Control+3');
  await expect(stream(page).getByText('No comments yet')).toBeVisible();
});

test('marks chosen words, comments them, answers and resolves', async ({ page }) => {
  await chooseLine(page, 3);
  const bar = page.getByRole('toolbar', { name: 'Tools for the chosen words' });
  await bar.getByRole('button', { name: 'Comment' }).click();
  await page.keyboard.type('Check this.');
  await page.keyboard.press('Control+Enter');
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page).getByText('Check this.')).toBeVisible();

  await page.getByRole('textbox', { name: 'Reply to Test Person' }).fill('আমি দেখছি');
  await page.keyboard.press('Control+Enter');
  await expect(cards(page).getByText('আমি দেখছি')).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);

  await cards(page).getByRole('button', { name: 'Resolve' }).click();
  await expect(cards(page).getByRole('button', { name: 'Open again' })).toBeVisible();
  await stream(page).getByRole('button', { name: 'Open 0' }).click();
  // The chosen comment stays in the list until another place is clicked.
  await expect(cards(page)).toHaveCount(1);
  await page.mouse.click(...(await place(page, 300, 400)));
  await expect(stream(page).getByText('No comment fits this choice')).toBeVisible();

  await page.keyboard.press('Control+Shift+S');
  await expect.poll(() => lastSaving(page)).toMatchObject({ isCopy: true });
  const { operations } = (await lastSaving(page)).changes;
  expect(operations.map((/** @type {{ type: string }} */ { type }) => type)).toEqual([
    'add',
    'setText',
    'addReply',
    'setResolved',
  ]);
  expect(operations[0].mark).toMatchObject({ kind: 'highlight', page: 1, author: 'Test Person' });
  expect(operations[0].mark.quads).toHaveLength(1);
});

test('moves and resizes a shape with the keys, and undo takes it back', async ({ page }) => {
  await drawRectangle(page);
  const frame = page.getByRole('group', { name: /^Rectangle on page 1/ });
  await cards(page).getByRole('button', { name: 'Move with the arrow keys' }).click();
  await expect(frame).toBeFocused();
  const before = await frame.boundingBox();
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Control+Shift+ArrowRight');
  await expect
    .poll(async () => (await frame.boundingBox())?.y)
    .toBeGreaterThan((before?.y ?? 0) + 15);
  await expect
    .poll(async () => (await frame.boundingBox())?.width)
    .toBeGreaterThan((before?.width ?? 0) + 8);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => frame.boundingBox()).toEqual(before);
  await page.keyboard.press('Control+z');
  await expect(cards(page)).toHaveCount(0);
  await page.keyboard.press('Control+y');
  await expect(cards(page)).toHaveCount(1);
  await cards(page)
    .getByRole('button', { name: /^Test Person/ })
    .click();
  await cards(page).getByRole('button', { name: 'Move with the arrow keys' }).click();
  await expect(frame).toBeFocused();
  await page.keyboard.press('Delete');
  await expect(cards(page)).toHaveCount(0);
});

test('drags a shape and its corner', async ({ page }) => {
  await drawRectangle(page);
  const frame = page.getByRole('group', { name: /^Rectangle on page 1/ });
  const before = await frame.boundingBox();
  await drag(page, await place(page, 20, 95), await place(page, 120, 145));
  await expect
    .poll(async () => (await frame.boundingBox())?.x)
    .toBeCloseTo((before?.x ?? 0) + 100, 0);
  const corner = await frame.locator('.handle').last().boundingBox();
  if (!corner) throw new Error('No handle');
  const [x, y] = [corner.x + corner.width / 2, corner.y + corner.height / 2];
  const { width = 0 } = (await frame.boundingBox()) ?? {};
  await drag(page, [x, y], [x + 40, y]);
  await expect.poll(async () => (await frame.boundingBox())?.width).toBeCloseTo(width + 40, 0);
});

test('writes on the page, but only letters that it can write', async ({ page }) => {
  await tools(page).getByRole('button', { name: 'Text box' }).click();
  await page.mouse.click(...(await place(page, 40, 80)));
  const words = page.getByRole('textbox', { name: 'Words on the page' });
  await words.fill('ঠিক');
  await expect(page.getByText('cannot be written on a page yet')).toBeVisible();
  await words.fill('Paid in full');
  await expect(page.getByText('cannot be written on a page yet')).toBeHidden();
  await page.mouse.click(...(await place(page, 300, 400)));
  await expect(cards(page).getByText('Paid in full')).toBeVisible();
});

test('puts a stamp and a note on a page without the mouse', async ({ page }) => {
  const area = page.getByRole('region', { name: /^Pages of/ });
  await tools(page).getByRole('button', { name: 'Stamps' }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('menuitem', { name: 'Confidential' }).press('Enter');
  await area.focus();
  await page.keyboard.press('Enter');
  await expect(cards(page)).toHaveCount(1);
  await expect(page.getByRole('group', { name: /^Stamp on page 1/ })).toBeVisible();
  await tools(page).getByRole('button', { name: 'Comment', exact: true }).focus();
  await page.keyboard.press('Enter');
  await area.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('textbox', { name: 'Comment', exact: true })).toBeFocused();
  await expect(cards(page)).toHaveCount(2);
});

test('asks before it replaces the original, once', async ({ page }) => {
  await drawRectangle(page);
  await expect(page).toHaveTitle(/Report\.pdf/);
  await page.keyboard.press('Control+s');
  const dialog = page.getByRole('dialog', { name: 'How do you want to save?' });
  await fadedIn(dialog);
  await expect(dialog.getByRole('button', { name: 'Save a copy…' })).toBeFocused();
  const { violations } = await new AxeBuilder({ page }).include('[role=dialog]').analyze();
  expect(violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  expect(await lastSaving(page)).toBeUndefined();

  await page.keyboard.press('Control+s');
  await dialog.getByRole('button', { name: 'Save a copy…' }).click();
  await expect(page).toHaveTitle(/Report \(copy\)\.pdf/);
  // The tab is the copy now, so it is saved without a question.
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+s');
  await expect
    .poll(() => lastSaving(page))
    .toMatchObject({ isCopy: false, changes: { operations: [] } });
  await expect(dialog).toBeHidden();
});

test('a signed file can only be saved as a copy', async ({ page }) => {
  await page.evaluate(() => {
    /** @type {any} */ (window).nativeReadings['Signed.pdf'] = { marks: [], isSigned: true };
  });
  await openFiles(page, { name: 'Signed.pdf', bytes: numberedPdf(1, 'contract') });
  await expect(page.getByText('Page 1 of the contract')).toBeVisible();
  await tools(page).getByRole('button', { name: 'Comment', exact: true }).click();
  await expect(stream(page).getByText('No comments yet')).toBeVisible();
  const words = await settledBox(page.getByText('Page 1 of the contract'));
  await page.mouse.click(words.x + 40, words.y + 120);
  await expect(cards(page)).toHaveCount(1);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+s');
  const dialog = page.getByRole('dialog', { name: 'What should happen to the signature?' });
  await expect(dialog.getByRole('button')).toHaveText([
    '',
    'Drop my changes',
    'Save as new file…',
    'Cancel',
  ]);
  await expect(dialog).toContainText('PhReader drops your changes: 1 comment.');
  await fadedIn(dialog);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await dialog.getByRole('button', { name: 'Drop my changes' }).click();
  await expect(dialog).toBeHidden();
  await expect(cards(page)).toHaveCount(0);
  // Nothing is left to ask about, but it is not lost.
  await page.keyboard.press('Control+y');
  await expect(cards(page)).toHaveCount(1);
});

test('says when saving failed and keeps the changes', async ({ page }) => {
  await drawRectangle(page);
  await page.evaluate(() => {
    /** @type {any} */ (window).nativeCommands.save_document = () => {
      throw { code: 'FILE_CHANGED', message: 'changed' };
    };
  });
  await page.keyboard.press('Control+s');
  await page.getByRole('button', { name: 'Replace the original' }).click();
  await expect(page.getByText('Report.pdf was not saved')).toBeVisible();
  await expect(cards(page)).toHaveCount(1);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
});

test('closing asks what to do with the changes', async ({ page }) => {
  await drawRectangle(page);
  const dialog = page.getByRole('dialog', { name: 'Save the changes to Report.pdf?' });
  await page.keyboard.press('Control+w');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(cards(page)).toHaveCount(1);

  const isDestroyed = async () =>
    (await nativeCalls(page)).some(({ command }) => command === 'plugin:window|destroy');
  await page.evaluate(() => {
    // Its answer comes only after the question.
    void (/** @type {any} */ (window).sendNativeEvent('tauri://close-requested'));
  });
  await expect(dialog).toBeVisible();
  expect(await isDestroyed()).toBe(false);
  await dialog.getByRole('button', { name: 'Don’t save' }).click();
  await expect.poll(isDestroyed).toBe(true);
});

test('shows marks of a file and lets others only be answered', async ({ page }) => {
  const foreign = {
    id: 'other-1',
    object: '99R',
    page: 1,
    turns: 0,
    kind: 'rectangle',
    rect: [100, 500, 200, 560],
    quads: [],
    strokes: [],
    line: null,
    color: '#1557b0',
    width: 1,
    fontSize: 0,
    lines: [],
    textWidth: 0,
    text: 'From another app',
    author: 'Ben Okri',
    created: '',
    replies: [],
    isResolved: false,
    isLocked: false,
    fill: null,
    font: 'sans',
    isBold: false,
    isItalic: false,
    image: null,
  };
  await page.evaluate(
    (marks) => {
      /** @type {any} */ (window).nativeReadings['Shared.pdf'] = { marks, isSigned: false };
    },
    [foreign, { ...foreign, id: 'hidden-1', kind: 'hidden', text: '' }],
  );
  await openFiles(page, { name: 'Shared.pdf', bytes: numberedPdf(2) });
  await expect(stream(page).getByText('Read-only annotation · page 1')).toBeVisible();
  await cards(page)
    .getByRole('button', { name: /Ben Okri/ })
    .click();
  await expect(cards(page).getByRole('textbox', { name: 'Reply to Ben Okri' })).toBeVisible();
  await expect(cards(page).getByRole('button', { name: 'Edit the comment' })).toHaveCount(0);
  await expect(cards(page).getByRole('button', { name: /^Move with/ })).toHaveCount(0);
});

test('chooses and marks words with the keyboard alone', async ({ page }) => {
  const chosen = () => page.evaluate(() => String(window.getSelection()));
  const pages = page.getByRole('region', { name: 'Pages of Report.pdf' });
  // The words are written again when the comments open.
  await settledBox(line(page, 1));
  await pages.focus();
  await page.keyboard.press('Enter');
  expect(await chosen()).toBe('Line');
  await page.keyboard.press('ArrowRight');
  expect(await chosen()).toBe('1');
  await page.keyboard.press('ArrowDown');
  expect(await chosen()).toBe('2');
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Shift+ArrowRight');
  expect(await chosen()).toBe('2 of the');
  // Backwards the word where it began stays chosen.
  for (let step = 0; step < 3; step++) await page.keyboard.press('Shift+ArrowLeft');
  expect(await chosen()).toBe('Line 2');
  await expect(page.getByRole('toolbar', { name: 'Tools for the chosen words' })).toBeVisible();
  await page.keyboard.press('Control+Shift+h');
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page)).toContainText('Highlight');

  // With a tool in the hand Enter marks. Esc first lets go of the words.
  await tools(page).getByRole('button', { name: 'Underline' }).click();
  await pages.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  expect(await chosen()).toBe('');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Enter');
  await expect(cards(page)).toHaveCount(2);
  await page.keyboard.press('Control+Shift+S');
  await expect.poll(() => lastSaving(page)).toMatchObject({ isCopy: true });
  const { operations } = (await lastSaving(page)).changes;
  expect(operations.map((/** @type {any} */ { mark }) => [mark.kind, mark.quads.length])).toEqual([
    ['highlight', 1],
    ['underline', 2],
  ]);
});

test('saves the comments as a text file', async ({ page }) => {
  await page.keyboard.press('Control+k');
  await page.keyboard.type('Export comments');
  await page.keyboard.press('Enter');
  const own = page.getByRole('dialog', { name: 'Export comments' });
  await expect(own).toContainText('No comments yet');
  await expect(own.getByRole('button', { name: 'Save text…' })).toBeDisabled();
  await own.getByRole('button', { name: 'Cancel' }).click();

  await chooseLine(page, 3);
  const bar = page.getByRole('toolbar', { name: 'Tools for the chosen words' });
  await bar.getByRole('button', { name: 'Comment' }).click();
  await page.keyboard.type('Check this.');
  await page.keyboard.press('Control+Enter');
  await page.getByRole('textbox', { name: 'Reply to Test Person' }).fill('Done');
  await page.keyboard.press('Control+Enter');
  await page.keyboard.press('Control+k');
  await page.keyboard.type('Export comments');
  await page.keyboard.press('Enter');
  await expect(own.locator('pre')).toContainText('Check this.');
  await fadedIn(own);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await own.getByRole('button', { name: 'Save text…' }).click();
  await expect(page.getByRole('dialog', { name: 'The comments are saved' })).toBeVisible();
  const { args } = (await nativeCalls(page)).find(({ command }) => command === 'save_text') ?? {};
  expect(args.name).toBe('Report comments.txt');
  expect(args.text).toMatch(
    /^— Page 1 —\n\nHighlight · Test Person · .+ · Open\nCheck this\.\n {4}Reply by Test Person · .+\n {4}Done\n$/,
  );
});
