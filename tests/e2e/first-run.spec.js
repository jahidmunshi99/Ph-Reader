/**
 * @file The first start (S02): the welcome card, its question about updates, and going on without it.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { numberedPdf } from '../pdf-builder.js';
import { nativeCalls, openApp, openFiles, pretendNative } from './native-mock.js';

/** @typedef {import('@playwright/test').Page} Page */

/**
 * Opens the app as it is the first time.
 *
 * @param {Page} page The page.
 * @param {'windows' | 'macos'} [os] The system.
 */
async function startFirst(page, os = 'windows') {
  await pretendNative(page, { os, arch: 'x86_64' });
  await page.addInitScript(() => {
    const internals = /** @type {any} */ (window).__TAURI_INTERNALS__;
    const { invoke } = internals;
    internals.invoke = async (/** @type {string} */ command, /** @type {any[]} */ ...rest) => {
      const answer = await invoke(command, ...rest);
      if (command === 'load_settings') answer.settings.checkUpdates = null;
      return answer;
    };
  });
  await openApp(page);
}

const card = (/** @type {Page} */ page) =>
  page.getByRole('region', { name: 'Welcome to PhReader' });
const question = (/** @type {Page} */ page) =>
  page.getByRole('checkbox', { name: 'Check for updates automatically' });
const callsOf = async (/** @type {Page} */ page, /** @type {string} */ name) =>
  (await nativeCalls(page)).filter(({ command }) => command === name);
const answer = async (/** @type {Page} */ page) =>
  (await callsOf(page, 'save_settings')).at(-1)?.args.settings.checkUpdates;

test('the card asks before anything uses the network', async ({ page }) => {
  await startFirst(page);
  await expect(card(page)).toBeVisible();
  await expect(question(page)).not.toBeChecked();
  await expect(page.getByRole('heading', { name: 'Popular tools' })).toHaveCount(0);
  const more = page.getByRole('button', { name: 'What is sent?' });
  await more.click();
  await expect(more).toHaveAttribute('aria-expanded', 'true');
  await expect(card(page).getByText('github.com, where PhReader is published')).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);

  await page.getByText('Dark', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await answer(page)).toBeNull();
  await page.getByText('Check for updates automatically').click();
  expect(await callsOf(page, 'check_update')).toEqual([]);
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Popular tools' })).toBeVisible();
  await expect.poll(() => answer(page)).toBe(true);
  await expect.poll(async () => (await callsOf(page, 'check_update')).length).toBe(1);
});

test('closing the card means no', async ({ page }) => {
  await startFirst(page);
  await card(page).getByRole('button', { name: 'Close' }).click();
  await expect(card(page)).toHaveCount(0);
  await expect.poll(() => answer(page)).toBe(false);
  expect(await callsOf(page, 'check_update')).toEqual([]);
});

test('a file can be opened first, and the card waits', async ({ page }) => {
  await startFirst(page);
  await openFiles(page, { name: 'Report.pdf', bytes: numberedPdf(3) });
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
  await page.keyboard.press('Control+1');
  await expect(card(page)).toBeVisible();
  expect(await callsOf(page, 'save_settings')).toEqual([]);
});

test('the default app is chosen in Windows Settings', async ({ page }) => {
  await startFirst(page);
  const button = card(page).getByRole('button', { name: 'Open Windows Settings' });
  await button.click();
  await expect.poll(async () => (await callsOf(page, 'open_default_apps')).length).toBe(1);
  await page.evaluate(() => {
    /** @type {any} */ (window).nativeCommands.open_default_apps = () => {
      throw { code: 'INTERNAL', message: 'no' };
    };
  });
  await button.click();
  await expect(card(page).getByRole('alert')).toContainText('Open it from the Start menu');
});

test('on a Mac the card tells the way in Finder', async ({ page }) => {
  await startFirst(page, 'macos');
  await expect(card(page)).toContainText('In Finder, choose a PDF');
  await expect(card(page).getByRole('button', { name: /Settings/ })).toHaveCount(0);
});

test('Start stays visible in the smallest window', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 600 });
  await startFirst(page);
  await page.getByRole('button', { name: 'What is sent?' }).click();
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeInViewport({
    ratio: 1,
  });
  await expect(card(page).getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 });
});
