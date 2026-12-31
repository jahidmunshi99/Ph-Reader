/**
 * @file The recent files on Home and in Settings.
 */
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { numberedPdf } from '../pdf-builder.js';
import {
  chooseFiles,
  nativeCalls,
  openApp,
  openFiles,
  pretendNative,
  openSettings,
} from './native-mock.js';

const report = { name: 'Report.pdf', bytes: numberedPdf(12) };
const windows = /** @type {const} */ ({ os: 'windows', arch: 'x86_64' });
const old = {
  id: 900,
  name: 'Old-Floor-Plan.pdf',
  pageCount: 6,
  isProtected: false,
  isMissing: true,
  previews: [],
  openedAt: '2025-12-14T10:00:00.000Z',
};

test('Home lists what was opened, with previews', async ({ page }) => {
  await pretendNative(page, windows);
  await openApp(page);
  await expect(page.getByText('Your recent files will appear here')).toBeVisible();
  await openFiles(page, report);
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
  const remembered = async () =>
    (await nativeCalls(page)).filter(({ command }) => command === 'remember_document');
  await expect.poll(async () => (await remembered()).length).toBe(1);
  await page.keyboard.press('Control+1');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  const card = page.getByRole('button', { name: /^Report\.pdf Today, .* 12 pages$/ });
  await expect(card.locator('img')).toHaveCount(2);

  await page.getByRole('radio', { name: 'List' }).click();
  await expect(card.locator('img')).toHaveCount(0);
  await card.click();
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
});

test('a star keeps a file on top of Home', async ({ page }) => {
  await pretendNative(page, windows, {}, [{ ...old, isMissing: false }]);
  await openApp(page);
  await openFiles(page, report);
  const star = page.getByRole('button', { name: 'Star this file' });
  await star.click();
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Control+1');
  const starred = page.getByRole('region', { name: 'Starred' });
  const recent = page.getByRole('region', { name: 'Recent' });
  await expect(starred.getByRole('button', { name: /^Report\.pdf Today/ })).toBeVisible();
  await expect(recent.getByRole('button', { name: /^Report\.pdf/ })).toHaveCount(0);
  await recent.getByRole('button', { name: 'Star Old-Floor-Plan.pdf' }).click();
  await expect(page.getByText('All your recent files have a star')).toBeVisible();
  await starred.getByRole('button', { name: 'Star Report.pdf' }).click();
  await expect(recent.getByRole('button', { name: /^Report\.pdf Today/ })).toBeVisible();
  await page.keyboard.press('Control+Tab');
  await expect(star).toHaveAttribute('aria-pressed', 'false');
});

test('a document can get a star after the list was cleared, but not when it is off', async ({
  page,
}) => {
  await pretendNative(page, windows);
  await openApp(page);
  await openFiles(page, report);
  const star = page.getByRole('button', { name: 'Star this file' });
  await expect(star).toHaveAttribute('aria-pressed', 'false');
  await openSettings(page, 'Privacy and network');
  await page.getByRole('button', { name: 'Clear…' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Clear', exact: true }).click();
  await page.keyboard.press('Control+Tab');
  await star.click();
  await expect(star).toHaveAttribute('aria-pressed', 'true');

  await openSettings(page, 'Privacy and network');
  const remember = page.getByRole('switch', { name: 'Remember recent files' });
  await remember.press('Space');
  await expect(remember).not.toBeChecked();
  await page.getByRole('button', { name: 'Clear…' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Clear', exact: true }).click();
  await page.keyboard.press('Control+Tab');
  await expect(star).toHaveAttribute('aria-disabled', 'true');
});

test('protected files have no preview', async ({ page }) => {
  await pretendNative(page, windows);
  await openApp(page);
  const bytes = readFileSync('tests/fixtures/password-is-open-sesame.pdf');
  await openFiles(page, { name: 'Secret.pdf', bytes });
  await expect(page.getByRole('dialog').getByLabel('Password', { exact: true })).toBeFocused();
  await page.keyboard.type('open sesame');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Page 1 of the secret')).toBeVisible();
  await page.keyboard.press('Control+1');
  await expect(page.getByText('No preview: protected')).toBeVisible();
  const call = (await nativeCalls(page)).find(({ command }) => command === 'remember_document');
  expect(call?.args).toMatchObject({ isProtected: true, previews: [] });
});

test('a moved file says so and can be located', async ({ page }) => {
  await pretendNative(page, windows, {}, [old]);
  await openApp(page);
  await expect(page.getByText('File moved or deleted')).toBeVisible();
  await expect(page.getByText('14 Dec 2025 · 6 pages')).toBeVisible();
  await chooseFiles(page, [report]);
  await page.getByRole('button', { name: 'Locate… Old-Floor-Plan.pdf' }).click();
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
  await page.keyboard.press('Control+1');
  await expect(page.getByRole('button', { name: /^Report\.pdf Today/ })).toBeVisible();
  await expect(page.getByText('Old-Floor-Plan.pdf')).toBeHidden();
});

test('the list can be cleared and switched off', async ({ page }) => {
  await pretendNative(page, windows, {}, [old]);
  await openApp(page);
  await expect(page.getByText('File moved or deleted')).toBeVisible();
  await openSettings(page, 'Privacy and network');
  await page.getByRole('button', { name: 'Clear…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Clear the recent files?' });
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await dialog.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.getByText('Remember recent files').scrollIntoViewIfNeeded();
  const remember = page.getByRole('switch', { name: 'Remember recent files' });
  await remember.press('Space');
  await expect(remember).not.toBeChecked();
  // The hidden parts of the switches do not make the window itself scroll.
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBe(0);
  await page.keyboard.press('Control+1');
  await expect(page.getByText('Recent files are switched off')).toBeVisible();
  await openFiles(page, report);
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
  const commands = (await nativeCalls(page)).map(({ command }) => command);
  expect(commands).not.toContain('remember_document');
});

for (const scheme of /** @type {const} */ (['light', 'dark'])) {
  test(`Home with files has no accessibility problems in the ${scheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await pretendNative(page, windows, {}, [
      old,
      { ...old, id: 901, name: 'Lease.pdf', isMissing: false, isProtected: true },
      { ...old, id: 902, name: 'Plain.pdf', isMissing: false },
    ]);
    await openApp(page);
    await expect(page.getByText('No preview: protected')).toBeVisible();
    for (const look of ['Cards', 'List']) {
      await page.getByRole('radio', { name: look }).click();
      const result = await new AxeBuilder({ page }).analyze();
      expect(result.violations).toEqual([]);
    }
  });
}
