/**
 * @file The Help menu: the help itself, About, the licences of everything in the app, and the pages of the project.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { nativeCalls, openApp, pretendNative } from './native-mock.js';
import { fadedIn } from './fade.js';

/** @typedef {import('@playwright/test').Page} Page */

const openHelp = async (/** @type {Page} */ page, /** @type {string} */ name) => {
  await page.getByRole('menuitem', { name: 'Help', exact: true }).click();
  await page.getByRole('menuitem', { name }).click();
};

test.beforeEach(async ({ page }) => {
  await pretendNative(page, { os: 'windows', arch: 'x86_64' });
  await page.setViewportSize({ width: 960, height: 600 });
  await openApp(page);
});

test('F1 opens the help, which can be searched and read with the keyboard', async ({ page }) => {
  await page.keyboard.press('F1');
  const dialog = page.getByRole('dialog', { name: 'PhReader help' });
  const topics = dialog.getByRole('listbox', { name: 'Topics' });
  await expect(topics.getByRole('option')).toHaveCount(10);
  const text = dialog.getByRole('region');
  await expect(text).toHaveAccessibleName('Open and read');
  await topics.getByRole('option', { name: 'Open and read' }).focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(text).toHaveAccessibleName('Comments and marks');
  await expect(text).toContainText('Choose Comment > Export comments.');
  await expect(text).toContainText('Ctrl+Shift+H');
  await fadedIn(dialog);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await expect(dialog.getByRole('button', { name: 'Close' }).last()).toBeInViewport({ ratio: 1 });

  await dialog.getByRole('searchbox').fill('merge');
  await expect(topics.getByRole('option')).toHaveCount(1);
  await expect(text.getByRole('heading', { level: 4 })).toHaveText(['Make one PDF from several']);
  await dialog.getByRole('searchbox').fill('no such thing');
  await expect(dialog.getByText('Nothing found')).toBeVisible();
  await expect(text).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('the help begins with what is done now, and leads to the shortcuts', async ({ page }) => {
  await page.keyboard.press('Control+5');
  await openHelp(page, 'PhReader help');
  const dialog = page.getByRole('dialog', { name: 'PhReader help' });
  await expect(dialog.getByRole('region')).toHaveAccessibleName('Move and split pages');
  await dialog.getByRole('button', { name: 'Keyboard shortcuts' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Keyboard shortcuts' })).toBeInViewport();
});

test('the licences of all parts can be found, read and saved', async ({ page }) => {
  await openHelp(page, 'About PhReader');
  await page.getByRole('button', { name: 'Open-source licences' }).click();
  const dialog = page.getByRole('dialog', { name: 'Open-source licences' });
  const list = dialog.getByRole('listbox');
  const text = dialog.getByRole('region', { name: /^Licence text of/ });
  await expect(text).toContainText('License');

  await dialog.getByRole('searchbox').fill('pdf.js');
  await list.getByRole('option', { name: 'PDF.js' }).click();
  await expect(text).toContainText('Apache License');
  await dialog.getByRole('searchbox').fill('mpl-2.0');
  await expect(list.getByRole('option')).toHaveCount(5);
  await expect(dialog).toContainText('https://crates.io/crates/cssparser/');
  await expect(text).toBeInViewport({ ratio: 1 });

  await fadedIn(dialog);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);

  await dialog.getByRole('button', { name: 'Save all as text…' }).click();
  await expect(dialog.getByRole('status').getByText('Saved')).toBeVisible();
  const saved = (await nativeCalls(page)).find(({ command }) => command === 'save_attachment');
  expect(saved).toBeTruthy();

  await dialog.getByRole('searchbox').fill('no such part');
  await expect(dialog.getByText('Nothing found')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('the text of a licence is copied', async ({ page, context, browserName }) => {
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-write']);
  await openHelp(page, 'Open-source licences');
  const dialog = page.getByRole('dialog', { name: 'Open-source licences' });
  await dialog.getByRole('button', { name: 'Copy text' }).click();
  await expect(dialog.getByRole('status').getByText('Copied')).toBeVisible();
});

test('a problem is reported in the browser, after a question', async ({ page }) => {
  const opened = async () => (await nativeCalls(page)).filter((c) => c.command === 'open_link');
  await openHelp(page, 'Report a problem…');
  const dialog = page.getByRole('dialog', { name: 'Open this link?' });
  await expect(dialog).toContainText('https://github.com/jahidmunshi99/Ph-Reader/issues/new');
  await expect(dialog).toContainText('Everyone can read it');
  expect(await opened()).toHaveLength(0);
  await dialog.getByRole('button', { name: 'Open link' }).click();
  await expect(dialog).toHaveCount(0);
  expect(await opened()).toHaveLength(1);
});
