/**
 * @file Opening and reading documents in a real browser, with PDFs made by the tests.
 */
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { makePdf, numberedPdf } from '../pdf-builder.js';
import { fadedIn } from './fade.js';
import { chooseFiles, nativeCalls, openApp, openFiles, pretendNative } from './native-mock.js';
import { inkOn } from './page-ink.js';

const report = { name: 'Report.pdf', bytes: numberedPdf(12) };
const letter = { name: 'Letter.pdf', bytes: numberedPdf(3, 'letter') };
const secret = {
  name: 'Secret.pdf',
  bytes: readFileSync('tests/fixtures/password-is-open-sesame.pdf'),
};

/** @typedef {import('@playwright/test').Page} Page */

const pages = (/** @type {Page} */ page) => page.getByRole('region', { name: /^Pages of/ });
const pageField = (/** @type {Page} */ page) => page.getByRole('textbox', { name: /^Page, of/ });
const tabs = (/** @type {Page} */ page) => page.getByRole('toolbar', { name: 'Open tabs' });

/**
 * Chooses how the pages are placed.
 *
 * @param {Page} page The page.
 * @param {string} name Name of the way.
 */
async function placePages(page, name) {
  await page.getByRole('button', { name: /^Page view, / }).click();
  await page.getByRole('menuitem', { name }).click();
}

test.beforeEach(async ({ page }) => {
  await pretendNative(page, { os: 'windows', arch: 'x86_64' });
  await openApp(page);
  await expect(page.getByRole('heading', { name: 'Welcome to PhReader' })).toBeVisible();
});

test('opens a file, draws its pages and names it', async ({ page }) => {
  await openFiles(page, report);
  await expect(pages(page)).toBeFocused();
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
  await expect.poll(() => inkOn(page, 1)).toBeGreaterThan(200);
  await expect(page).toHaveTitle('Report.pdf • PhReader');
  await expect(page.getByRole('status').first()).toHaveText('Read, Report.pdf is open');
  await expect(pageField(page)).toHaveValue('1');
  await expect(page.getByText('/ 12')).toBeVisible();
  const problems = (await nativeCalls(page)).filter(({ command }) => command === 'log_problem');
  expect(problems).toEqual([]);
});

test('leaves a menu open while a document becomes ready', async ({ page }) => {
  await page.evaluate(() => {
    const native = /** @type {any} */ (window);
    const read = native.nativeCommands.read_document;
    const whenReady = new Promise((resolve) => (native.goOn = resolve));
    native.nativeCommands.read_document = async (/** @type {any} */ args) => {
      await whenReady;
      return read(args);
    };
  });
  await openFiles(page, report);
  await expect(tabs(page).getByRole('button', { name: /^Report\.pdf/ })).toBeVisible();
  await page.getByRole('menuitem', { name: 'File', exact: true }).click();
  const command = page.getByRole('menuitem', { name: /^Export text/ });
  await expect(command).toHaveAttribute('aria-disabled', 'true');
  await page.evaluate(() => /** @type {any} */ (window).goOn());
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
  await expect(command).toBeVisible();
  await expect(command).not.toHaveAttribute('aria-disabled', 'true');
});

test('goes to pages with the field, the keys and by scrolling', async ({ page }) => {
  await openFiles(page, report);
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
  await pageField(page).fill('9');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Page 9 of the report')).toBeInViewport();
  await pageField(page).fill('99');
  await page.keyboard.press('Enter');
  await expect(pageField(page)).toHaveValue('9');
  await pages(page).focus();
  await page.keyboard.press('Home');
  await expect(pageField(page)).toHaveValue('1');
  await pages(page).evaluate((area) => area.scrollTo(0, area.scrollHeight));
  await expect(pageField(page)).toHaveValue('12');
  await expect(page.getByText('Page 12 of the report')).toBeVisible();
});

test('zooms with the keys, the list and the window', async ({ page }) => {
  await openFiles(page, report);
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
  const zoom = page.getByRole('button', { name: /^Zoom, / });
  await zoom.click();
  await page.getByRole('menuitem', { name: '100 %' }).click();
  await expect(zoom).toHaveText('100 %');
  await page.keyboard.press('Control+=');
  await expect(zoom).toHaveText('110 %');
  await page.keyboard.press('Control+-');
  await expect(zoom).toHaveText('100 %');
  await page.keyboard.press('Control+Shift++');
  await expect(zoom).toHaveText('110 %');

  await page.getByRole('button', { name: 'Fit width' }).click();
  const widthOf = async () => (await page.locator('.page').first().boundingBox())?.width ?? 0;
  const wide = await widthOf();
  await page.setViewportSize({ width: 1000, height: 700 });
  await expect.poll(widthOf).toBeLessThan(wide - 100);
});

test('shows one page, all pages or two, and turns the view', async ({ page }) => {
  await openFiles(page, report);
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
  await placePages(page, 'Single page');
  await expect(page.locator('.page')).toHaveCount(1);
  await pages(page).focus();
  await expect(async () => {
    await page.keyboard.press('PageDown');
    await expect(pageField(page)).toHaveValue('2', { timeout: 200 });
  }).toPass();
  await page.keyboard.press('End');
  await expect(page.getByText('Page 12 of the report')).toBeVisible();

  await placePages(page, 'Two pages');
  await expect(page.locator('.spread')).toHaveCount(6);
  await expect(page.getByText('Page 12 of the report')).toBeInViewport();
  await placePages(page, 'Continuous');
  await expect(page.locator('.page')).toHaveCount(12);

  const box = await page.locator('.page').first().boundingBox();
  await page.getByRole('button', { name: 'Rotate view' }).click();
  await expect
    .poll(async () => {
      const turned = await page.locator('.page').first().boundingBox();
      return (turned?.width ?? 0) > (turned?.height ?? 0);
    })
    .toBe(true);
  expect(box?.height).toBeGreaterThan(box?.width ?? 0);
});

test('text can be selected, and the hand moves the page instead', async ({ page }) => {
  await openFiles(page, report);
  const line = page.getByText('Page 1 of the report');
  await line.dblclick({ position: { x: 10, y: 8 } });
  expect(await page.evaluate(() => String(getSelection()).trim())).toBe('Page');
  await page.getByRole('radio', { name: 'Move the page (hand)' }).click();
  const box = await pages(page).boundingBox();
  if (!box) throw new Error('nothing to drag');
  await page.mouse.move(box.x + 300, box.y + 400);
  await page.mouse.down();
  await page.mouse.move(box.x + 300, box.y + 100, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => pages(page).evaluate((area) => area.scrollTop)).toBeGreaterThan(250);
});

test('several documents keep their own page in their own tab', async ({ page }) => {
  await openFiles(page, report, letter);
  await expect(page.getByText('Page 1 of the letter')).toBeVisible();
  const tab = (/** @type {string} */ name) => tabs(page).getByRole('button', { name, exact: true });
  await tab('Report.pdf').click();
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
  await pageField(page).fill('7');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Page 7 of the report')).toBeInViewport();
  await page.keyboard.press('Control+Tab');
  await expect(page.getByText('Page 1 of the letter')).toBeVisible();
  await page.keyboard.press('Control+Shift+Tab');
  await expect(page.getByText('Page 7 of the report')).toBeInViewport();
  await expect(pageField(page)).toHaveValue('7');

  // Opening it again only goes to it.
  await tab('Letter.pdf').click();
  await openFiles(page, report);
  await expect(tab('Report.pdf')).toHaveCount(1);
  await expect(tab('Report.pdf')).toHaveAttribute('aria-current', 'page');

  await page.keyboard.press('Control+1');
  await expect(tab('Report.pdf')).not.toHaveAttribute('aria-current');
  await tab('Report.pdf').click();
  await page.keyboard.press('Control+w');
  await expect(tab('Letter.pdf')).toHaveAttribute('aria-current', 'page');
  await tabs(page).getByRole('button', { name: 'Close Letter.pdf' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect
    .poll(
      async () => (await nativeCalls(page)).filter((c) => c.command === 'close_document').length,
    )
    .toBe(2);
});

test('another workspace keeps the document and its page', async ({ page }) => {
  await openFiles(page, report);
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
  await pageField(page).fill('5');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Page 5 of the report')).toBeInViewport();
  await page.keyboard.press('Control+3');
  await expect(page.getByRole('toolbar', { name: 'Review tools' })).toBeVisible();
  await expect(page.getByText('Page 5 of the report')).toBeInViewport();
  // The toolbar for reading is only there while reading.
  await expect(page.getByRole('toolbar', { name: 'Document tools' })).toBeHidden();
  await page.getByRole('button', { name: 'Close Review' }).click();
  await expect(pageField(page)).toHaveValue('5');
  await expect(page.getByText('Page 5 of the report')).toBeInViewport();
});

test('the toolbar fits in every window', async ({ page }) => {
  await openFiles(page, report);
  const toolbar = page.getByRole('toolbar', { name: 'Document tools' });
  await expect(toolbar).toBeVisible();
  for (const width of [960, 1100, 1120, 1280, 1920]) {
    await page.setViewportSize({ width, height: 720 });
    const hidden = await toolbar.evaluate((bar) => bar.scrollWidth - bar.clientWidth);
    expect(hidden, `${width} px`).toBe(0);
  }
});

test('asks for a password until it fits, and never logs it', async ({ page }) => {
  await openFiles(page, secret);
  const dialog = page.getByRole('dialog', { name: 'This file is protected' });
  await expect(dialog.getByLabel('Password', { exact: true })).toBeFocused();
  await page.keyboard.type('wrong');
  await page.keyboard.press('Enter');
  await expect(dialog.getByText('That password didn’t open the file. Try again.')).toBeVisible();
  await fadedIn(dialog);
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations).toEqual([]);
  await page.keyboard.type('open sesame');
  await dialog.getByRole('button', { name: 'Show the password' }).click();
  await expect(dialog.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'text');
  await dialog.getByRole('button', { name: 'Open' }).click();
  await expect(page.getByText('Page 1 of the secret')).toBeVisible();
  expect(JSON.stringify(await nativeCalls(page))).not.toContain('sesame');
});

test('cancelling the password closes the document', async ({ page }) => {
  await openFiles(page, secret);
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome to PhReader' })).toBeVisible();
  await expect(tabs(page).getByRole('button', { name: 'Secret.pdf' })).toHaveCount(0);
});

test('says what is wrong with files that cannot be shown', async ({ page }) => {
  await openFiles(page, { name: 'Notes.pdf', bytes: Buffer.from('only some words\n'.repeat(99)) });
  await expect(page.getByRole('alert')).toContainText('Notes.pdf cannot be shown');
  await expect(page.getByRole('alert')).toContainText('It is not a PDF');
  await openFiles(page, { name: 'Empty.pdf', bytes: Buffer.alloc(0) });
  await expect(page.getByRole('alert')).toContainText('Empty.pdf cannot be shown');

  await chooseFiles(
    page,
    [],
    [
      { name: 'A.pdf', code: 'FILE_NOT_FOUND' },
      { name: 'B.pdf', code: 'PERMISSION_DENIED' },
    ],
  );
  await page.keyboard.press('Control+o');
  const message = page.getByRole('alert').filter({ hasText: '2 files were not opened' });
  await expect(message).toContainText('A.pdf and B.pdf');
  await message.getByRole('button', { name: 'Close' }).click();
  await expect(message).toBeHidden();
});

test('opens files that are dropped on the window', async ({ page }) => {
  const opened = await chooseFiles(page, [letter]);
  await page.evaluate(
    (opened) => /** @type {any} */ (window).sendNativeEvent('documents-dropped', opened),
    opened,
  );
  await expect(page.getByText('Page 1 of the letter')).toBeVisible();
});

test('opens files that come from the file manager while it runs, each once', async ({ page }) => {
  const opened = await chooseFiles(page, [letter]);
  await page.evaluate((opened) => {
    const { nativeCommands, sendNativeEvent } = /** @type {any} */ (window);
    const answers = [opened];
    nativeCommands.handed_documents = () => answers.pop() ?? { documents: [], failures: [] };
    sendNativeEvent('documents-handed');
    sendNativeEvent('documents-handed');
  }, opened);
  await expect(page.getByText('Page 1 of the letter')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Close .*letter/i })).toHaveCount(1);
});

test('shows pages of different sizes and directions', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  const bytes = makePdf({
    pages: [
      { lines: ['Tall page'] },
      { lines: ['Wide page'], size: [1191, 842] },
      { lines: ['Turned page'], rotate: 90 },
      { lines: ['Tiny page'], size: [200, 200] },
    ],
  });
  await openFiles(page, { name: 'Mixed.pdf', bytes });
  await expect(page.getByText('Tall page')).toBeVisible();
  for (const [index, words] of ['Tall', 'Wide', 'Turned', 'Tiny'].entries()) {
    await pageField(page).fill(String(index + 1));
    await page.keyboard.press('Enter');
    await expect(page.getByText(`${words} page`)).toBeVisible();
    await expect(pageField(page)).toHaveValue(String(index + 1));
    const box = await page.locator('.page').nth(index).boundingBox();
    if (index === 1 || index === 2) expect(box?.width).toBeGreaterThan(box?.height ?? 0);
  }
});

test('the reader works in the smallest window and with F6', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 600 });
  await openFiles(page, report);
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
  const more = page.getByRole('button', { name: 'More tools' });
  for (const control of [pageField(page), page.getByRole('button', { name: /^Page view/ }), more]) {
    await expect(control).toBeInViewport({ ratio: 1 });
  }
  await page.keyboard.press('Shift+F6');
  await expect(page.getByRole('button', { name: 'Navigator', exact: true })).toBeFocused();
  await page.keyboard.press('F6');
  await expect(pages(page)).toBeFocused();
  await expect(page.getByRole('button', { name: 'Rotate view' })).toBeHidden();
  await more.click();
  await expect(page.getByRole('menuitem', { name: /^Undo/ })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await page.getByRole('menuitem', { name: 'Focus column' }).click();
  await expect(page.getByRole('slider', { name: 'Place in the document' })).toBeVisible();
});

for (const scheme of /** @type {const} */ (['light', 'dark'])) {
  test(`the reader has no accessibility problems in the ${scheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await openFiles(page, report);
    await expect(page.getByText('Page 1 of the report')).toBeVisible();
    const result = await new AxeBuilder({ page }).analyze();
    expect(result.violations).toEqual([]);
  });
}

test('zooming right after a jump stays on the new page', async ({ page }) => {
  await openFiles(page, report);
  await expect(page.getByText('Page 1 of the report')).toBeVisible();
  await pages(page).focus();
  for (const number of [12, 1, 12]) {
    await pageField(page).fill(String(number));
    // Both within one frame, faster than PDF.js notices the jump.
    await pageField(page).evaluate((field) => {
      const press = (/** @type {KeyboardEventInit} */ init) =>
        field.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...init }));
      press({ key: 'Enter', code: 'Enter' });
      press({ key: '-', code: 'Minus', ctrlKey: true });
    });
    await expect(page.getByText(`Page ${number} of the report`)).toBeInViewport();
    await expect(pageField(page)).toHaveValue(String(number));
  }
});
