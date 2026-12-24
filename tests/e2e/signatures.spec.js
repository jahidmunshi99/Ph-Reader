/**
 * @file Digital signatures and the visual signature in Protect (S16). The answers are those that the
 * native side gives for the same files; a Rust test keeps them equal.
 */
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { numberedPdf } from '../pdf-builder.js';
import { fadedIn } from './fade.js';
import { nativeCalls, openApp, openFiles, pretendNative } from './native-mock.js';
import { drag, settledBox } from './pointer.js';

/** @typedef {import('@playwright/test').Page} Page */

const folder = 'tests/fixtures/signatures';
const answers = JSON.parse(readFileSync(`${folder}/answers.json`, 'utf8'));
const nothing = { signatures: [], revisions: [], hasMore: false };

const panel = (/** @type {Page} */ page) =>
  page.getByRole('complementary', { name: 'Signatures and protection' });
const tool = (/** @type {Page} */ page, /** @type {string} */ name) =>
  page.getByRole('toolbar', { name: 'Protection tools' }).getByRole('button', { name });
const check = (/** @type {Page} */ page, /** @type {string} */ id) =>
  panel(page).locator(`[data-check="${id}"]`);

/**
 * Opens a signed file with the panel.
 *
 * @param {Page} page The page.
 * @param {string} name Name of the test file.
 * @param {object} [answer] What the native side says about it.
 */
async function openSigned(page, name, answer = answers[name]) {
  await page.evaluate((answer) => {
    /** @type {any} */ (window).nativeCommands.read_signatures = () => answer;
  }, answer);
  const file = readFileSync(`${folder}/${name}.pdf`);
  await openFiles(page, { name: 'Lease.pdf', bytes: file });
  await expect(page.locator('.page canvas').first()).toBeVisible();
  await page.keyboard.press('Control+6');
  await tool(page, 'Verify signatures').click();
  await expect(panel(page)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await pretendNative(page, { os: 'windows', arch: 'x86_64' });
  await openApp(page);
});

test('gives five separate answers about a signature', async ({ page }) => {
  await openSigned(page, 'signed');
  await expect(panel(page).getByRole('button', { name: /^Abdul Karim/ })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await expect(check(page, 'integrity')).toContainText('Signed content has not changed');
  await expect(check(page, 'identity')).toContainText('through PhReader test root');
  await expect(check(page, 'validity')).toContainText('Valid at the signing time');
  await expect(check(page, 'stamping')).toContainText('time comes from signer’s clock');
  await expect(check(page, 'changes')).toContainText('None');
  await expect(panel(page)).toContainText('No changes after the last signature.');
  await expect(panel(page)).toContainText('Whether a certificate was revoked is not known.');
  await expect(page.getByRole('button', { name: 'Signature of Abdul Karim' })).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);

  await panel(page).getByRole('button', { name: 'Certificate details…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Certificate' });
  await expect(dialog).toContainText('Riverside Notary CA');
  await expect(dialog).toContainText('1 Jan 2036');
  await fadedIn(dialog);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('shows what was added after signing', async ({ page }) => {
  await openSigned(page, 'signed-commented');
  await expect(check(page, 'integrity')).toContainText('Signed revision (Rev. 1) is intact');
  await expect(check(page, 'changes')).toHaveAttribute('data-tone', 'warning');
  await expect(check(page, 'changes')).toContainText('1 comment added');
  await expect(panel(page)).toContainText('Rev. 2 · not signed');
  const place = page.getByRole('button', { name: /^Added after signing \(Rev\. 2\)/ });
  await place.hover();
  await expect(page.getByRole('tooltip')).toContainText('Comment by F. Akter');

  await panel(page).getByRole('button', { name: 'Compare Rev. 1 and Rev. 2' }).click();
  const dialog = page.getByRole('dialog', { name: 'Compare Rev. 1 and Rev. 2' });
  await expect(dialog.locator('canvas')).toHaveCount(2);
  await expect(dialog.locator('.added-place')).toHaveCount(1);
  await expect(dialog).toContainText('Page 1 of 2');
  await dialog.getByRole('button', { name: 'Next page' }).click();
  await expect(dialog).toContainText('Page 2 of 2');
  await expect(dialog.locator('.added-place')).toHaveCount(0);
  const next = dialog.getByRole('button', { name: 'Next changed page' });
  await next.click();
  await expect(dialog).toContainText('Page 1 of 2');
  // It stays there with the focus. Without a focus in the dialog Esc would do nothing.
  await expect(next).toBeFocused();
  await expect(next).toBeDisabled();
  await fadedIn(dialog);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  // The signed version is only the start of the file, and it does not have the comment.
  await panel(page).getByRole('button', { name: 'View signed version (Rev. 1)' }).click();
  const old = page.getByRole('dialog', { name: 'Rev. 1' });
  await expect(old.locator('canvas')).toHaveCount(1);
  const { end } = answers['signed-commented'].revisions[0];
  const reads = (await nativeCalls(page)).filter(({ command }) => command === 'read_document');
  expect(reads.some(({ args }) => args.end === end)).toBe(true);
});

test('says when the author does not allow a change', async ({ page }) => {
  await openSigned(page, 'certified-commented');
  await expect(check(page, 'changes')).toHaveAttribute('data-tone', 'bad');
  await expect(check(page, 'changes')).toContainText('The author does not allow this');
  await expect(panel(page)).toContainText('Filling in forms and signing');
});

test('a broken signature says nothing about the person', async ({ page }) => {
  const [first] = answers.signed.signatures;
  const signatures = [{ ...first, integrity: 'broken', identity: 'unknown' }];
  await openSigned(page, 'signed', { ...answers.signed, signatures });
  await expect(check(page, 'integrity')).toHaveAttribute('data-tone', 'bad');
  for (const id of ['identity', 'validity']) {
    await expect(check(page, id)).toHaveAttribute('data-tone', 'open');
    await expect(check(page, id)).toContainText('does not fit the content');
  }
  // It is seen while the card is closed too.
  await panel(page)
    .getByRole('button', { name: /^Abdul Karim/ })
    .click();
  await expect(panel(page)).toContainText('Something is wrong');
});

test('lists several signatures', async ({ page }) => {
  await openSigned(page, 'signed-twice');
  await expect(panel(page)).toContainText('Rev. 1 · signed by Abdul Karim');
  await expect(panel(page)).toContainText('Rev. 2 · signed by Farhana Akter');
  await expect(check(page, 'changes')).toContainText('1 signature added');
  await page.getByRole('button', { name: 'Signature of Farhana Akter' }).click();
  await expect(check(page, 'integrity')).toContainText('Signed content has not changed');
});

test('says when nothing is signed, and gives the other facts', async ({ page }) => {
  await openSigned(page, 'signed', nothing);
  await expect(panel(page)).toContainText('No digital signatures');
  await panel(page).getByRole('tab', { name: 'Security' }).click();
  await expect(panel(page)).toContainText('Password to open');
  await panel(page).getByRole('tab', { name: 'Document' }).click();
  await expect(panel(page)).toContainText('Lease.pdf');
  await tool(page, 'Mark area').click();
  await expect(panel(page)).toBeHidden();
  await expect(page.getByRole('complementary', { name: 'Marks' })).toBeVisible();
});

test('says why the signatures cannot be checked, and tries again', async ({ page }) => {
  await page.evaluate(() => {
    /** @type {any} */ (window).nativeCommands.read_signatures = () => {
      throw { code: 'ENGINE_FAILED', message: 'gone' };
    };
  });
  await openFiles(page, { name: 'Lease.pdf', bytes: numberedPdf(2) });
  await expect(page.locator('.page canvas').first()).toBeVisible();
  await page.keyboard.press('Control+6');
  await tool(page, 'Verify signatures').click();
  await expect(panel(page)).toContainText('The signatures cannot be checked');
  await page.evaluate((answer) => {
    /** @type {any} */ (window).nativeCommands.read_signatures = () => answer;
  }, nothing);
  await panel(page).getByRole('button', { name: 'Try again' }).click();
  await expect(panel(page)).toContainText('No digital signatures');
});

test('the panel lies over the page in a small window', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 600 });
  const pages = page.getByRole('region', { name: /^Pages of/ });
  await openSigned(page, 'signed-commented');
  const before = (await pages.boundingBox())?.width;
  await panel(page).getByRole('button', { name: 'Close' }).click();
  await expect(panel(page)).toBeHidden();
  await tool(page, 'Verify signatures').click();
  await expect(panel(page)).toBeVisible();
  expect((await pages.boundingBox())?.width).toBe(before);
});

/**
 * Opens a plain file and the dialog for a visual signature.
 *
 * @param {Page} page The page.
 * @returns {Promise<import('@playwright/test').Locator>} The dialog.
 */
async function openVisual(page) {
  if (!(await page.locator('.page canvas').first().isVisible())) {
    await openFiles(page, { name: 'Lease.pdf', bytes: numberedPdf(2) });
    await expect(page.locator('.page canvas').first()).toBeVisible();
  }
  await page.keyboard.press('Control+6');
  await tool(page, 'Add visual signature…').click();
  const dialog = page.getByRole('dialog', { name: 'Add visual signature' });
  await expect(dialog).toContainText('Visual signature — not a digital signature');
  return dialog;
}

test('places a typed signature as a picture and remembers it only when asked', async ({ page }) => {
  let dialog = await openVisual(page);
  await expect(dialog.getByRole('button', { name: 'Place on page' })).toBeDisabled();
  await dialog.getByLabel('Your name').fill('Abdul Karim');
  await fadedIn(dialog);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await dialog.getByText('Save for next time').click();
  await dialog.getByRole('button', { name: 'Place on page' }).click();
  await expect(dialog).toBeHidden();
  const picture = page.locator('.mark-layer image, .mark-layer img');
  await expect(picture).toHaveCount(1);
  const added = (await nativeCalls(page)).filter(({ command }) => command === 'add_picture');
  expect(added).toHaveLength(1);

  dialog = await openVisual(page);
  await expect(dialog.getByLabel('Your name')).toHaveValue('Abdul Karim');
  await dialog.getByText('Save for next time').click();
  await dialog.getByRole('button', { name: 'Place on page' }).click();
  await expect(picture).toHaveCount(2);
  dialog = await openVisual(page);
  await expect(dialog.getByLabel('Your name')).toHaveValue('');
});

test('places a drawn signature', async ({ page }) => {
  const dialog = await openVisual(page);
  await dialog.getByRole('tab', { name: 'Draw' }).click();
  const box = await settledBox(dialog.getByRole('img', { name: 'Field for drawing, empty' }));
  await drag(page, [box.x + 40, box.y + 30], [box.x + 240, box.y + 110]);
  await expect(dialog.getByRole('img', { name: 'Your drawn signature' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Clear' }).click();
  await expect(dialog.getByRole('button', { name: 'Place on page' })).toBeDisabled();
  await drag(page, [box.x + 40, box.y + 30], [box.x + 240, box.y + 110]);
  await dialog.getByRole('button', { name: 'Place on page' }).click();
  await expect(page.locator('.mark-layer image, .mark-layer img')).toHaveCount(1);
});
