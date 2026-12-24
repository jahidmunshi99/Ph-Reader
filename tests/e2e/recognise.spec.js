/**
 * @file Recognizing text in the Process workspace. The native side is a stand-in here; the program that
 * reads the pages and the writing of the text are tested in `src-tauri/tests/recognition.rs`.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { makePdf } from '../pdf-builder.js';
import { fadedIn } from './fade.js';
import { nativeCalls, openApp, openFiles, pretendNative } from './native-mock.js';

/** @typedef {import('@playwright/test').Page} Page */

const scan = { name: 'Scan.pdf', bytes: readFileSync('tests/fixtures/scan.pdf') };
/** The second page is empty, and the third is turned. */
const mixed = {
  name: 'Mixed.pdf',
  bytes: makePdf({
    pages: [{ lines: ['A page with words'] }, {}, { rotate: 90, lines: ['Turned'] }],
  }),
};

const dialog = (/** @type {Page} */ page) =>
  page.getByRole('dialog', { name: 'Recognise text (OCR)' });
const list = (/** @type {Page} */ page) =>
  page.getByRole('complementary', { name: 'Recognised text' });
/** The words belong to the box or circle beside them. */
const choose = (/** @type {Page} */ page, /** @type {string} */ words) =>
  dialog(page).locator('label').getByText(words, { exact: true }).click();
const start = (/** @type {Page} */ page) => dialog(page).getByRole('button', { name: 'Start' });

/**
 * Gives the arguments of all calls of a native command.
 *
 * @param {Page} page The page.
 * @param {string} command Its name.
 * @returns {Promise<any[]>} The arguments.
 */
async function argsOf(page, command) {
  return (await nativeCalls(page)).filter((call) => call.command === command).map((it) => it.args);
}

/**
 * Lets the native side wait before it answers for a page.
 *
 * @param {Page} page The page.
 * @returns {Promise<void>} Resolves when it waits from now on. `window.goOn()` lets it answer.
 */
function holdPages(page) {
  return page.evaluate(() => {
    const app = /** @type {any} */ (window);
    const answer = app.nativeCommands.recognize_page;
    const wait = new Promise((resolve) => (app.goOn = resolve));
    app.nativeCommands.recognize_page = async (/** @type {any[]} */ ...given) => {
      await wait;
      return answer(...given);
    };
  });
}

const goOn = (/** @type {Page} */ page) =>
  page.evaluate(() => /** @type {any} */ (window).goOn(null));

/**
 * Lets a native command fail.
 *
 * @param {Page} page The page.
 * @param {string} command Its name.
 * @param {string} code Code of the error.
 */
async function letFail(page, command, code) {
  await page.evaluate(([command, code]) => {
    /** @type {any} */ (window).nativeCommands[command] = () => {
      throw { code, message: 'test' };
    };
  }, /** @type {const} */ ([command, code]));
}

/**
 * Opens a file and the dialog.
 *
 * @param {Page} page The page.
 * @param {import('./native-mock.js').TestFile} [file] The file.
 */
async function openDialog(page, file = scan) {
  await openFiles(page, file);
  await expect(page.getByRole('region', { name: `Pages of ${file.name}` })).toBeVisible();
  await page.keyboard.press('Control+7');
  await page.getByRole('button', { name: 'Recognise text…' }).first().click();
  await fadedIn(dialog(page));
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await pretendNative(page, { os: 'windows', arch: 'x86_64' });
  await openApp(page);
});

test('makes a searchable copy of a scan', async ({ page }) => {
  await openDialog(page);
  await expect(dialog(page).getByRole('radio', { name: 'Scanned pages only (3)' })).toBeChecked();
  await expect(dialog(page).getByRole('checkbox', { name: 'English' })).toBeChecked();
  await expect(dialog(page)).toContainText('Nothing is uploaded. The scan is kept.');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await holdPages(page);
  await start(page).click();
  await expect(dialog(page)).toBeHidden();
  await expect(list(page).getByRole('listitem')).toHaveCount(3);
  await expect(list(page).getByText('Recognising…').first()).toBeVisible();
  const progress = page.getByRole('progressbar', { name: 'Recognising text… page 1 of 3' });
  await expect(progress).toBeVisible();
  await expect(page.getByRole('button', { name: 'Jobs (1)' })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await goOn(page);
  await expect(page.getByRole('button', { name: /^Scan \(searchable\)\.pdf/ })).toBeVisible();
  const pictures = (await argsOf(page, 'recognize_page')).map(({ page }) => JSON.parse(page));
  expect(pictures).toHaveLength(3);
  expect(pictures[0]).toMatchObject({ dpi: 300, languages: ['english'], data: 'fast' });
  const [saved] = await argsOf(page, 'save_recognized');
  expect(saved.name).toBe('Scan (searchable).pdf');
  expect(saved.texts.map((/** @type {any} */ text) => text.page).sort()).toEqual([1, 2, 3]);
  expect(saved.texts[0].lines[0].words.map((/** @type {any} */ word) => word.text)).toEqual([
    'Water',
    'report',
  ]);

  // The list of jobs leads to the new file.
  await page.getByRole('button', { name: /^Scan\.pdf/ }).click();
  await expect(list(page).getByText('Done · 94 % confidence')).toHaveCount(3);
  await page.getByRole('button', { name: 'Jobs', exact: true }).click();
  const jobs = page.getByRole('complementary', { name: 'Jobs' });
  await expect(jobs).toContainText('Text recognised and saved');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await jobs.getByRole('button', { name: 'Open' }).click();
  await expect(page.getByRole('region', { name: 'Pages of Scan (searchable).pdf' })).toBeVisible();
  await jobs.getByRole('button', { name: 'Clear' }).click();
  await expect(jobs).toContainText('No jobs');
});

test('keeps text away that a page has already, and knows how a page is turned', async ({
  page,
}) => {
  await openDialog(page, mixed);
  await expect(dialog(page).getByRole('radio', { name: 'Scanned pages only (1)' })).toBeChecked();
  await choose(page, 'Pages');
  await expect(start(page)).toBeDisabled();
  await dialog(page).getByRole('textbox').fill('1-9');
  await expect(dialog(page)).toContainText('This file has 3 pages.');
  await dialog(page).getByRole('textbox').fill('2-3');
  // The second line of the stand-in gets the place of the words that the third page has.
  await page.evaluate(() => {
    /** @type {any} */ (window).nativeCommands.recognize_page = (
      /** @type {unknown} */ _,
      /** @type {any} */ headers,
    ) => {
      const { width, height } = JSON.parse(headers.page);
      const isTurned = width > height;
      const line = (/** @type {number} */ x, /** @type {number} */ y) => ({
        start: [x, y],
        end: [x + 100, y],
        height: 40,
        isFirst: true,
        words: [{ text: 'word', from: 0, to: 1, confidence: 90 }],
      });
      // 300 pixels are 72 points. The words begin 56 points from the left and 70 from the top.
      const x = (isTurned ? 842 - 772 : 56) * (300 / 72);
      return [
        line(x, 1200),
        isTurned
          ? { ...line(0, 0), start: [width - 285, 260], end: [width - 285, 360] }
          : line(9, 90),
      ];
    };
  });
  await start(page).click();
  await expect.poll(async () => (await argsOf(page, 'save_recognized')).length).toBe(1);
  const [{ texts }] = await argsOf(page, 'save_recognized');
  const byPage = Object.fromEntries(
    texts.map((/** @type {any} */ text) => [text.page, text.lines]),
  );
  expect(byPage[2]).toHaveLength(2);
  expect(byPage[3]).toHaveLength(1);
  // On the page that is turned to the right, a line goes up in the units of the page.
  const [line] = byPage[3];
  expect(line.end[1] - line.start[1]).toBeCloseTo(24, 0);
  expect(line.end[0]).toBeCloseTo(line.start[0], 1);
});

test('writes plain text with the best quality in two languages', async ({ page }) => {
  await openDialog(page);
  await choose(page, 'Bengali');
  await choose(page, 'Current page (1)');
  await choose(page, 'Plain text (.txt)');
  await dialog(page).getByRole('radio', { name: 'Best' }).click();
  await start(page).click();
  await expect(page.getByText('Saved as a text file.')).toBeVisible();
  const [saved] = await argsOf(page, 'save_text');
  expect(saved).toMatchObject({ name: 'Scan.txt', text: 'Water report\n\nSecond paragraph\n' });
  const pictures = (await argsOf(page, 'recognize_page')).map(({ page }) => JSON.parse(page));
  expect(pictures.map(({ dpi }) => dpi)).toEqual([300, 400]);
  expect(pictures[0]).toMatchObject({ languages: ['english', 'bengali'], data: 'best' });
  // The message can be closed.
  await page.getByText('Text recognised and saved').locator('../../..').getByRole('button').click();
  await expect(page.getByText('Saved as a text file.')).toBeHidden();
});

test('keeps nothing after cancelling', async ({ page }) => {
  await openDialog(page);
  await holdPages(page);
  await start(page).click();
  await expect(page.getByRole('progressbar').first()).toBeVisible();
  // One at a time.
  await expect(page.getByRole('button', { name: 'Recognise text…' }).first()).toBeDisabled();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(list(page)).toBeHidden();
  await goOn(page);
  await page.getByRole('button', { name: 'Jobs', exact: true }).click();
  await expect(page.getByRole('complementary', { name: 'Jobs' })).toContainText(
    'Nothing was kept.',
  );
  expect(await argsOf(page, 'save_recognized')).toEqual([]);
});

test('closing the document stops the work', async ({ page }) => {
  await openDialog(page);
  await holdPages(page);
  await start(page).click();
  await expect(page.getByRole('button', { name: 'Jobs (1)' })).toBeVisible();
  await page.getByRole('button', { name: 'Close Scan.pdf' }).click();
  await expect(page.getByRole('button', { name: 'Jobs', exact: true })).toBeVisible();
  await goOn(page);
  expect(await argsOf(page, 'save_recognized')).toEqual([]);
});

test('a result that was not saved waits', async ({ page }) => {
  await openDialog(page);
  await letFail(page, 'save_recognized', 'FILE_NOT_SAVED');
  await start(page).click();
  await expect(page.getByRole('alert')).toContainText('The file was not saved.');
  // Cancelling the window for the place keeps it too.
  await page.evaluate(() => {
    /** @type {any} */ (window).nativeCommands.save_recognized = () => ({
      documents: [],
      failures: [],
    });
  });
  await page.getByRole('button', { name: 'Save…' }).click();
  await expect(page.getByText('It is not saved yet.')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole('button', { name: 'Discard' }).click();
  await expect(page.getByText('It is not saved yet.')).toBeHidden();
});

test('says when nothing was found and when pages cannot be read', async ({ page }) => {
  await openDialog(page);
  await page.evaluate(() => {
    /** @type {any} */ (window).nativeCommands.recognize_page = () => [];
  });
  await start(page).click();
  await expect(page.getByText('No text was found')).toBeVisible();
  await expect(list(page).getByText('No new text found')).toHaveCount(3);

  await letFail(page, 'recognize_page', 'ENGINE_FAILED');
  await page.getByRole('button', { name: 'Recognise text…' }).first().click();
  await start(page).click();
  await expect(page.getByRole('alert')).toContainText('The text could not be recognised');
  await expect(list(page).getByText('Could not be read')).toHaveCount(3);
  expect(await argsOf(page, 'save_recognized')).toEqual([]);
});

test('the search offers it for the pages without text', async ({ page }) => {
  await openFiles(page, mixed);
  await expect(page.locator('.textLayer span').first()).toBeVisible();
  await page.keyboard.press('Control+f');
  await page.getByRole('searchbox', { name: 'Search in this document' }).fill('words');
  await page.getByRole('button', { name: 'Recognise text on 1 page…' }).click();
  await expect(dialog(page).getByRole('radio', { name: 'Pages', exact: true })).toBeChecked();
  await expect(dialog(page).getByRole('textbox')).toHaveValue('2');
});

test('needs a language and a document', async ({ page }) => {
  await page.keyboard.press('Control+7');
  await expect(page.getByText('Open a file to use Process')).toBeVisible();
  await openDialog(page);
  await choose(page, 'English');
  await expect(start(page)).toBeDisabled();
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('button', { name: 'Convert…' }).first()).toBeDisabled();
});
