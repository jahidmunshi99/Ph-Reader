/**
 * @file Unsaved work after a crash, and the messages about problems (S24). Loading the page again is the
 * crash: everything in the window is gone, and only what the native side keeps is left.
 */
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { numberedPdf } from '../pdf-builder.js';
import { choosePicture } from './choose-picture.js';
import { fadedIn } from './fade.js';
import {
  chooseFiles,
  nativeCalls,
  openApp,
  openFiles,
  pretendNative,
  openSettings,
} from './native-mock.js';
import { settledBox } from './pointer.js';

/** @typedef {import('@playwright/test').Page} Page */

const report = { name: 'Report.pdf', bytes: numberedPdf(3) };
const lease = { name: 'Lease.pdf', bytes: numberedPdf(2, 'lease') };

const offers = (/** @type {Page} */ page) =>
  page.getByRole('region', { name: 'Unsaved work was kept' });
const cards = (/** @type {Page} */ page) =>
  page.getByRole('complementary', { name: 'Comments' }).getByRole('listitem');
const calls = async (/** @type {Page} */ page, /** @type {string} */ command) =>
  (await nativeCalls(page)).filter((call) => call.command === command);

/**
 * Puts a note on the first page of the document on the screen.
 *
 * @param {Page} page The page.
 * @param {string} words Words of that page.
 */
async function addNote(page, words) {
  await page.keyboard.press('Control+3');
  await page.getByRole('button', { name: 'Comment', exact: true }).click();
  const box = await settledBox(page.getByText(words));
  await page.mouse.click(box.x + 40, box.y + 120);
  await expect(cards(page)).toHaveCount(1);
  await page.keyboard.press('Escape');
}

/**
 * Waits until something is kept.
 *
 * @param {Page} page The page.
 * @param {number} count How many documents.
 */
async function untilKept(page, count) {
  const names = async () =>
    Object.keys(JSON.parse((await page.evaluate(() => sessionStorage.getItem('work'))) ?? '{}'));
  await expect.poll(async () => (await names()).length).toBe(count);
}

/**
 * Opens two documents and changes both, then lets the app crash.
 *
 * @param {Page} page The page.
 */
async function loseTwo(page) {
  await openFiles(page, lease);
  await expect(page.getByText('Page 1 of the lease')).toBeVisible();
  await addNote(page, 'Page 1 of the lease');
  await untilKept(page, 1);
  await openFiles(page, report);
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
  await page.keyboard.press('Control+5');
  await page.getByRole('option', { name: /^Page 2/ }).click();
  await page.keyboard.press('Delete');
  await untilKept(page, 2);
  await openApp(page);
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await pretendNative(page, { os: 'windows', arch: 'x86_64' });
  await openApp(page);
});

test('Home offers the work again, and it comes back unsaved', async ({ page }) => {
  await loseTwo(page);
  await expect(offers(page).getByRole('listitem')).toHaveCount(2);
  await expect(offers(page).getByRole('listitem').first()).toContainText(
    /Report\.pdf1 change of the pageskept at \d+:\d\d/,
  );
  await expect(offers(page).getByRole('listitem').last()).toContainText('1 comment');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await offers(page).getByRole('button', { name: 'Restore Lease.pdf' }).click();
  await expect(page.getByText('Page 1 of the lease')).toBeVisible();
  await page.keyboard.press('Control+3');
  await expect(cards(page)).toHaveCount(1);
  // The other one still waits.
  await page.getByRole('button', { name: 'Show on Home' }).click();
  await offers(page).getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
  await expect(page.getByText('/ 2')).toBeVisible();
  await expect(page.getByText('Unsaved work was kept')).toBeHidden();

  // It is as unsaved as before: undo works, and a second crash costs nothing.
  await openApp(page);
  await expect(offers(page).getByRole('listitem')).toHaveCount(2);
  await offers(page).getByRole('button', { name: 'Restore both' }).click();
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
  await page.keyboard.press('Control+z');
  await expect(page.getByText('/ 3')).toBeVisible();
  await untilKept(page, 1);
});

test('work can be discarded, after a question', async ({ page }) => {
  await loseTwo(page);
  await offers(page).getByRole('button', { name: 'Discard all…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Discard the unsaved changes?' });
  await expect(dialog).toContainText('Report.pdf and Lease.pdf');
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await fadedIn(dialog);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await dialog.getByRole('button', { name: 'Discard' }).click();
  await expect(offers(page)).toBeHidden();
  await untilKept(page, 0);
});

test('pictures and pages of other files come back', async ({ page }) => {
  await openFiles(page, report);
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
  await page.keyboard.press('Control+4');
  await choosePicture(page, 'png');
  await page.getByRole('button', { name: 'Image' }).click();
  await expect(page.locator('.page image, .page img').first()).toBeVisible();
  await page.keyboard.press('Control+5');
  await chooseFiles(page, [lease]);
  await page.getByRole('button', { name: 'Insert', exact: true }).click();
  await page.getByRole('menuitem', { name: 'From a file…' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^Insert/ })
    .click();
  await expect(page.getByRole('option', { name: /^Page / })).toHaveCount(5);
  await expect.poll(async () => (await calls(page, 'keep_work')).at(-1)?.args.files.length).toBe(1);
  await openApp(page);

  await expect(offers(page)).toContainText('1 object, 1 change of the pages');
  await offers(page).getByRole('button', { name: 'Restore' }).click();
  await expect(page.getByText('/ 5')).toBeVisible();
  await expect(
    page
      .locator('.page')
      .getByText(/of the (lease|report)/)
      .first(),
  ).toBeVisible();
  const picture = page.locator('.page image, .page img').first();
  await expect(picture).toBeAttached();
  const source = await picture.evaluate(
    (element) => element.getAttribute('src') ?? element.getAttribute('href') ?? '',
  );
  // Half of it is blue, and the other half is not there.
  const colors = await page.evaluate(async (source) => {
    const image = new Image();
    image.src = source;
    await image.decode();
    const canvas = document.createElement('canvas');
    Object.assign(canvas, { width: image.width, height: image.height });
    const context = canvas.getContext('2d');
    context?.drawImage(image, 0, 0);
    return [10, 70].map((x) => [...(context?.getImageData(x, 20, 1, 1).data ?? [])]);
  }, source);
  expect(colors).toEqual([
    [21, 87, 176, 255],
    [0, 0, 0, 0],
  ]);
});

test('nothing is left when work was saved, undone or given up', async ({ page }) => {
  await openFiles(page, report);
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
  await addNote(page, 'Page 1 of the report');
  await untilKept(page, 1);
  await page.keyboard.press('Control+z');
  await untilKept(page, 0);
  await page.keyboard.press('Control+y');
  await untilKept(page, 1);
  await page.keyboard.press('Control+s');
  await page.getByRole('button', { name: 'Save a copy…' }).click();
  await untilKept(page, 0);
  await page.keyboard.press('Control+z');
  await untilKept(page, 1);
  await page.evaluate(() => {
    void (/** @type {any} */ (window).sendNativeEvent('tauri://close-requested'));
  });
  await page.getByRole('button', { name: 'Don’t save' }).click();
  await expect.poll(async () => (await calls(page, 'plugin:window|destroy')).length).toBe(1);
  await untilKept(page, 0);
});

test('nothing is kept of protected files, or when it is switched off', async ({ page }) => {
  const bytes = readFileSync('tests/fixtures/password-is-open-sesame.pdf');
  await openFiles(page, { name: 'Secret.pdf', bytes });
  await page.getByRole('dialog').getByLabel('Password', { exact: true }).fill('open sesame');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Page 1 of the secret')).toBeVisible();
  await addNote(page, 'Page 1 of the secret');
  await openFiles(page, report);
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
  await addNote(page, 'Page 1 of the report');
  await untilKept(page, 1);
  const [call] = await calls(page, 'keep_work');
  expect(call?.args.edits).toContain('operations');
  expect((await calls(page, 'keep_work')).map(({ args }) => args.id)).not.toContain(1);

  await openSettings(page, 'Storage and history');
  await page.getByRole('switch', { name: 'Keep unsaved work' }).press('Space');
  await untilKept(page, 0);
});

test('says when work cannot be kept or restored', async ({ page }) => {
  await page.evaluate(() => {
    /** @type {any} */ (window).nativeCommands.keep_work = () => {
      throw { code: 'FILE_NOT_SAVED', message: 'full' };
    };
  });
  await openFiles(page, report);
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
  await addNote(page, 'Page 1 of the report');
  const banner = page.getByRole('status').filter({ hasText: 'are not being kept' });
  await expect(banner).toBeVisible();
  // F6 reaches it.
  await page.getByRole('heading', { name: 'Review' }).click();
  for (let press = 0; press < 12; press++) {
    if (await banner.evaluate((element) => element.contains(document.activeElement))) break;
    await page.keyboard.press('F6');
  }
  await expect(banner.getByRole('button', { name: 'Close' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(banner).toBeHidden();

  await openApp(page);
  await openFiles(page, lease);
  await expect(page.getByText('Page 1 of the lease')).toBeVisible();
  await addNote(page, 'Page 1 of the lease');
  await untilKept(page, 1);
  await openApp(page);
  await page.evaluate(() => {
    const { nativeCommands } = /** @type {any} */ (window);
    const restore = nativeCommands.restore_work;
    let isFirst = true;
    nativeCommands.restore_work = (/** @type {any} */ args) => {
      const answer = restore(args);
      if (isFirst) answer.edits = '{"operations":[{"type":"later"}]}';
      isFirst = false;
      return answer;
    };
  });
  await offers(page).getByRole('button', { name: 'Restore' }).click();
  await expect(offers(page).getByRole('alert')).toContainText('Lease.pdf could not be restored');
  await untilKept(page, 1);
  await offers(page).getByRole('button', { name: 'Restore' }).click();
  await expect(page.getByText('Page 1 of the lease')).toBeVisible();
});

test('a failed saving says why and can be tried again', async ({ page }) => {
  await openFiles(page, report);
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
  await addNote(page, 'Page 1 of the report');
  const fail = (/** @type {object} */ error) =>
    page.evaluate((error) => {
      const { nativeCommands } = /** @type {any} */ (window);
      const save = nativeCommands.save_document;
      nativeCommands.save_document = () => {
        nativeCommands.save_document = save;
        throw error;
      };
    }, error);
  await fail({ code: 'DISK_FULL', message: 'full', space: [3_000_000, 12_000_000] });
  await page.keyboard.press('Control+s');
  await page.getByRole('button', { name: 'Save a copy…' }).click();
  const banner = page.getByRole('alert').filter({ hasText: 'The copy was not saved' });
  await expect(banner).toContainText(
    'The disk has 3 MB free and about 12 MB is needed. Your original file has not changed, and your edits are still open here.',
  );
  await expect(banner.getByRole('button', { name: 'Save somewhere else…' })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await fail({ code: 'ENGINE_FAILED', message: 'crashed' });
  await banner.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('PhReader recovered from a problem')).toBeVisible();
  await page.getByRole('button', { name: 'Save again' }).click();
  await expect(page.getByText('PhReader recovered from a problem')).toBeHidden();
  const saves = (await calls(page, 'save_document')).map(({ args }) => [args.isCopy, args.isAgain]);
  expect(saves).toEqual([
    [true, false],
    [true, true],
    [true, true],
  ]);
});
