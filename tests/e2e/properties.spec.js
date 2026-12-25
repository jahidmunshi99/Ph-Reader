/**
 * @file The Properties panel (S17). The native side is a stand-in here; what it writes into files is
 * tested in `src-tauri/tests/properties.rs`.
 */
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { makePdf, numberedPdf } from '../pdf-builder.js';
import { nativeCalls, openApp, openFiles, pretendNative } from './native-mock.js';

/** @typedef {import('@playwright/test').Page} Page */

const packet =
  '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">' +
  '<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:other="urn:other">' +
  '<dc:title><rdf:Alt><rdf:li xml:lang="x-default">Annual Water Quality Report 2026</rdf:li></rdf:Alt></dc:title>' +
  '<other:thing>stays</other:thing></rdf:Description></rdf:RDF></x:xmpmeta>';
const report = {
  name: 'Annual-Report-2026.pdf',
  bytes: makePdf({
    pages: [{ lines: ['One'] }, { lines: ['Two'], size: [842, 595] }],
    info: {
      Title: 'Annual Water Quality Report 2026',
      Author: 'R. Hossain',
      Subject: 'Drinking water monitoring',
      Keywords: 'water, quality, arsenic',
      Creator: 'Writer 24.8',
      Producer: 'LibreOffice 24.8',
      CreationDate: 'D:20260312091400Z',
    },
    packet,
  }),
};
const plain = { name: 'Plain.pdf', bytes: numberedPdf(1) };

const panelOf = (/** @type {Page} */ page) =>
  page.getByRole('complementary', { name: 'Properties' });

/**
 * Opens a file and its properties.
 *
 * @param {Page} page The page.
 * @param {{ name: string, bytes: Buffer }} file The file.
 * @returns {Promise<import('@playwright/test').Locator>} The panel.
 */
async function openWith(page, file) {
  await openFiles(page, file);
  await expect(page.locator('.page canvas').first()).toBeVisible();
  await page.keyboard.press('Control+d');
  const panel = panelOf(page);
  await expect(panel.getByRole('heading', { name: 'File', exact: true })).toBeVisible();
  return panel;
}

const lastCall = async (/** @type {Page} */ page) =>
  (await nativeCalls(page)).findLast(({ command }) => command === 'describe_document')?.args;

test.use({ timezoneId: 'UTC' });

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await pretendNative(page, { os: 'windows', arch: 'x86_64' });
  await openApp(page);
});

test('shows what is known about a document', async ({ page, context, browserName }) => {
  const isChromium = browserName === 'chromium';
  if (isChromium) await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const panel = await openWith(page, report);
  const value = (/** @type {string} */ name) =>
    panel
      .locator('dl > div')
      .filter({ has: page.getByText(name, { exact: true }) })
      .locator('dd');
  await expect(value('Title')).toHaveText('Annual Water Quality Report 2026');
  await expect(value('Keywords')).toHaveText('water, quality, arsenic');
  await expect(value('Created')).toHaveText('12 Mar 2026, 09:14');
  await expect(value('Modified')).toHaveText('Not set');
  await expect(value('PDF version')).toHaveText('1.7');
  await expect(value('Page size')).toHaveText('A4 · 210 × 297 mm');
  await expect(value('Pages')).toHaveText('2');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  // The size is that of the page on the screen.
  await page.getByRole('button', { name: 'Next page' }).first().click();
  await expect(value('Page size')).toHaveText('A4 landscape · 297 × 210 mm');

  await panel.getByRole('button', { name: 'Copy all properties' }).click();
  await expect(panel.getByRole('status').filter({ hasText: 'Copied' })).toBeVisible();
  if (isChromium) {
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toContain('Author: R. Hossain\nSubject: Drinking water monitoring');
  }

  const file = panel.getByRole('button', { name: 'File', exact: true });
  await file.click();
  await expect(file).toHaveAttribute('aria-expanded', 'false');
  await expect(panel.getByText('PDF producer')).toHaveCount(0);
  await page.keyboard.press('Control+d');
  await expect(panel).toHaveCount(0);
});

test('saves another description as a new file', async ({ page }) => {
  const panel = await openWith(page, report);
  const edit = panel.getByRole('button', { name: 'Edit the description' });
  await edit.click();
  await expect(panel.getByLabel('Title')).toBeFocused();
  const save = panel.getByRole('button', { name: 'Save as new file…' });
  await expect(save).toBeDisabled();
  await panel.getByLabel('Title').fill('Wells & <pumps>');
  await panel.getByLabel('Subject').fill('');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  // What is typed is still there after looking at another document.
  await openFiles(page, plain);
  await expect(panel.getByText('No title or author')).toBeVisible();
  await page.getByRole('button', { name: report.name, exact: true }).click();
  await expect(panel.getByLabel('Title')).toHaveValue('Wells & <pumps>');

  await page.evaluate(() => {
    /** @type {any} */ (window).describe = /** @type {any} */ (
      window
    ).nativeCommands.describe_document;
    /** @type {any} */ (window).nativeCommands.describe_document = () => {
      throw { code: 'FILE_NOT_SAVED', message: 'full' };
    };
  });
  await save.click();
  await expect(panel.getByRole('alert')).toContainText('The new file was not made');
  await expect(panel.getByLabel('Title')).toHaveValue('Wells & <pumps>');
  await page.evaluate(() => {
    /** @type {any} */ (window).nativeCommands.describe_document = /** @type {any} */ (
      window
    ).describe;
  });
  await save.click();
  const made = 'Annual-Report-2026 (new details).pdf';
  await expect(page.getByRole('button', { name: made, exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  const { description, name } = await lastCall(page);
  expect(name).toBe(made);
  expect(description).toMatchObject({ title: 'Wells & <pumps>', subject: '' });
  expect(description).not.toHaveProperty('author');
  expect(description.packet).toContain('Wells &amp; &lt;pumps&gt;');
  expect(description.packet).toContain('<other:thing>stays</other:thing>');
  expect(description.packet).not.toContain('Annual');

  // The old document is as it was.
  await page.getByRole('button', { name: report.name, exact: true }).click();
  await expect(edit).toBeVisible();
});

test('explains a missing title and goes back with Cancel', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 600 });
  const panel = await openWith(page, plain);
  await expect(panel).toContainText('Screen readers read the file name instead of a title.');
  await panel.getByRole('button', { name: 'Add title and author' }).click();
  await expect(panel.getByLabel('Title')).toBeFocused();
  await panel.getByRole('button', { name: 'Cancel' }).click();
  await expect(panel.getByRole('button', { name: 'Edit the description' })).toBeFocused();
  expect(await lastCall(page)).toBeUndefined();
});

test('opens security, fonts and what is in the file', async ({ page }) => {
  await page.evaluate(() => {
    /** @type {any} */ (window).nativeCommands.read_fonts = () => [
      { name: 'LiberationSerif', kind: 'trueType', isEmbedded: true },
      { name: 'ArialNarrow', kind: 'trueType', isEmbedded: false },
    ];
  });
  const attachments = [
    { name: 'data.csv', text: 'a,b' },
    { name: 'notes.txt', text: 'none' },
  ];
  const bytes = makePdf({ pages: [{ lines: ['One'], layer: 'Plan' }], attachments });
  const panel = await openWith(page, { name: 'Extras.pdf', bytes });
  const section = (/** @type {string} */ name) => panel.getByRole('button', { name, exact: true });
  await expect(panel.getByText('Not encrypted')).toBeVisible();
  await expect(panel.getByText('2 · 1 not embedded')).toBeVisible();
  await expect(panel.getByText('2 attachments, 1 layer')).toBeVisible();
  await expect(section('Fonts')).toHaveAttribute('aria-expanded', 'false');
  for (const name of ['Security', 'Fonts', 'In this file']) await section(name).click();
  await expect(panel.getByRole('listitem').first()).toContainText('ArialNarrow');
  await expect(panel.getByRole('listitem').first()).toContainText('Not embedded');
  await expect(panel.locator('dl > div').filter({ hasText: 'Printing' })).toContainText('Allowed');
  await expect(panel.locator('dl > div').filter({ hasText: 'Scripts' })).toContainText(
    'None found',
  );
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await panel.getByRole('button', { name: 'Show the attachments' }).click();
  await expect(page.getByRole('complementary', { name: 'Document' })).toContainText('data.csv');
  await panel.getByRole('button', { name: 'Change security…' }).click();
  await expect(page.getByRole('dialog', { name: 'Security properties' })).toBeVisible();
});

test('shows a form, and says when the fonts cannot be read', async ({ page }) => {
  await page.evaluate(() => {
    /** @type {any} */ (window).nativeCommands.read_fonts = () => {
      throw { code: 'ENGINE_FAILED', message: 'crashed' };
    };
  });
  const bytes = readFileSync('tests/fixtures/form.pdf');
  const panel = await openWith(page, { name: 'Form.pdf', bytes });
  await panel.getByRole('button', { name: 'In this file' }).click();
  await expect(panel.locator('dl > div').filter({ hasText: /^Form/ })).toContainText(/\d+ fields/);
  await expect(panel.getByText('Cannot be read')).toBeVisible();
  await panel.getByRole('button', { name: 'Fonts' }).click();
  await expect(panel).toContainText('The fonts cannot be read');
});
