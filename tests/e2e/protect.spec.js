/**
 * @file The Protect workspace: passwords and permissions. The native side is a stand-in here; what it
 * writes into files is tested in `src-tauri/tests/protection.rs`.
 */
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { numberedPdf } from '../pdf-builder.js';
import { fadedIn } from './fade.js';
import { nativeCalls, openApp, openFiles, pretendNative } from './native-mock.js';

/** @typedef {import('@playwright/test').Page} Page */

const plain = { name: 'Lease.pdf', bytes: numberedPdf(2) };
const secret = {
  name: 'Secret.pdf',
  bytes: readFileSync('tests/fixtures/password-is-open-sesame.pdf'),
};
const everything = { print: true, copy: true, comment: true, fill: true, change: true };

const dialogOf = (/** @type {Page} */ page) =>
  page.getByRole('dialog', { name: 'Security properties' });
const tool = (/** @type {Page} */ page, /** @type {string} */ name) =>
  page.getByRole('toolbar', { name: 'Protection tools' }).getByRole('button', { name });

/**
 * Opens a file in Protect and says how it is protected.
 *
 * @param {Page} page The page.
 * @param {{ name: string, bytes: Buffer }} file The file.
 * @param {object} [protection] What the native side finds.
 */
async function openIn(page, file, protection) {
  await page.evaluate(([name, protection]) => {
    if (protection) /** @type {any} */ (window).nativeProtections[name] = protection;
  }, /** @type {const} */ ([file.name, protection]));
  await openFiles(page, file);
  if (file === secret) {
    await page.getByRole('dialog').getByLabel('Password', { exact: true }).fill('open sesame');
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('.page canvas').first()).toBeVisible();
  await page.keyboard.press('Control+6');
}

/**
 * Gives what the last new file was made with.
 *
 * @param {Page} page The page.
 * @returns {Promise<any>} The arguments of the native command.
 */
async function lastWish(page) {
  const find = async () =>
    (await nativeCalls(page)).findLast(({ command }) => command === 'protect_document')?.args;
  await expect.poll(find).toBeTruthy();
  return find();
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await pretendNative(page, { os: 'windows', arch: 'x86_64' });
  await openApp(page);
});

test('gives a file a password', async ({ page }) => {
  await openIn(page, plain);
  await tool(page, 'Set password…').click();
  const dialog = dialogOf(page);
  const save = dialog.getByRole('button', { name: 'Save protected copy…' });
  await expect(dialog.getByRole('tab', { name: 'Password' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(dialog.getByLabel('New password')).toBeFocused();
  await page.keyboard.type('river7Glass');
  await expect(dialog).toContainText('Strong');
  await dialog.getByLabel('Confirm password').fill('river7glass');
  await expect(dialog).toContainText('Passwords do not match');
  await expect(save).toBeDisabled();
  await dialog.getByLabel('Confirm password').fill('river7Glass');
  await expect(dialog).toContainText('Passwords match');
  await expect(dialog).toContainText('Lease (protected).pdf · the original stays as it is.');
  await fadedIn(dialog);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await save.click();

  await expect(
    page.getByRole('toolbar', { name: 'Open tabs' }).getByRole('button', {
      name: 'Lease (protected).pdf',
      exact: true,
    }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(dialog).toHaveCount(0);
  const { source, protection, name } = await lastWish(page);
  expect(name).toBe('Lease (protected).pdf');
  expect(source.password).toBeNull();
  expect(protection).toEqual({
    password: 'river7Glass',
    permissions: everything,
    ownerPassword: null,
  });
});

test('limits what is allowed, with a password of its own', async ({ page }) => {
  await openIn(page, plain);
  await tool(page, 'Security properties').click();
  const dialog = dialogOf(page);
  await expect(dialog.getByRole('definition').first()).toHaveText('No');
  await dialog.getByRole('tab', { name: 'Permissions' }).click();
  await dialog.getByText('Comments and marks').click();
  await dialog.getByText('Changing pages and content').click();
  await dialog.getByLabel('Password for the permissions').fill('the owner');
  await dialog.getByRole('button', { name: 'Save protected copy…' }).click();
  const { protection } = await lastWish(page);
  expect(protection).toEqual({
    password: null,
    permissions: { ...everything, comment: false, change: false },
    ownerPassword: 'the owner',
  });
});

test('takes a password away, and opens a new protected file without asking', async ({ page }) => {
  await openIn(page, secret, {
    encryption: 'aes256',
    needsPassword: true,
    permissions: everything,
    mayChange: true,
  });
  await tool(page, 'Security properties').click();
  const dialog = dialogOf(page);
  await expect(dialog).toContainText('AES-256');
  await dialog.getByRole('tab', { name: 'Password' }).click();
  await dialog.getByText('Also restrict printing').click();
  await dialog.getByLabel('Password for the permissions').fill('open sesame');
  await expect(dialog.getByRole('button', { name: 'Save protected copy…' })).toBeDisabled();
  await dialog.getByLabel('Password for the permissions').fill('another');
  // The new file here is the old one, which opens with the password that was kept.
  await dialog.getByRole('button', { name: 'Save protected copy…' }).click();
  await expect(dialog).toHaveCount(0);
  expect((await lastWish(page)).protection.password).toBe('open sesame');
  await expect(page.locator('.page canvas').first()).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('button', { name: 'Secret.pdf', exact: true }).click();
  await tool(page, 'Set password…').click();
  await dialog.getByText('Require a password to open this file').click();
  await expect(dialog).toContainText('Everyone who gets it can open and change it.');
  await dialog.getByRole('button', { name: 'Save unprotected copy…' }).click();
  await expect.poll(async () => (await lastWish(page)).protection.password).toBeNull();
  expect((await lastWish(page)).source.password).toBe('open sesame');
});

test('asks for the password of the author, and says when nothing was written', async ({ page }) => {
  await openIn(page, plain, {
    encryption: 'rc4',
    needsPassword: false,
    permissions: { ...everything, print: false },
    mayChange: false,
    owner: 'the owner',
  });
  await tool(page, 'Set password…').click();
  const dialog = dialogOf(page);
  await expect(dialog).toContainText('The protection is locked');
  await fadedIn(dialog);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  const field = dialog.getByLabel('Password for the permissions');
  await field.fill('the owner');
  await dialog.getByRole('button', { name: 'Unlock' }).click();
  await dialog.getByRole('tab', { name: 'Permissions' }).click();
  await dialog.getByText('Printing', { exact: true }).click();
  await dialog.getByRole('tab', { name: 'Password' }).click();
  await dialog.getByText('Require a password to open this file').click();

  await page.evaluate(() => {
    /** @type {any} */ (window).nativeCommands.protect_document = () => {
      throw { code: 'FILE_NOT_SAVED', message: 'full' };
    };
  });
  await dialog.getByRole('button', { name: 'Save unprotected copy…' }).click();
  await expect(dialog.getByRole('alert')).toContainText('The new file was not made');
  expect((await lastWish(page)).source.password).toBe('the owner');
});
