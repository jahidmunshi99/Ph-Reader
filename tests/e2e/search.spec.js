/**
 * @file Searching the text of documents.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { makePdf } from '../pdf-builder.js';
import { openApp, openFiles, pretendNative } from './native-mock.js';

/** @typedef {import('@playwright/test').Page} Page */

const FILLER = Array.from({ length: 25 }, () => 'Nothing of interest is written in this line.');
const water = {
  name: 'Water.pdf',
  bytes: makePdf({
    pages: [
      { lines: ['Contents', ...FILLER] },
      { lines: [...FILLER, 'Arsenic levels in ground', 'water sources continued to fall.'] },
      { lines: [] },
      { lines: ['The arsenic limit', 'Arsenical compounds'] },
      { lines: ['End'] },
    ],
  }),
};
const other = { name: 'Other.pdf', bytes: makePdf({ pages: [{ lines: ['More arsenic'] }] }) };

const panel = (/** @type {Page} */ page) => page.getByRole('complementary', { name: 'Search' });
const field = (/** @type {Page} */ page) =>
  page.getByRole('searchbox', { name: 'Search in this document' });
const marks = (/** @type {Page} */ page) => page.locator('.search-marks span');
const pageField = (/** @type {Page} */ page) => page.getByRole('textbox', { name: /^Page, of/ });

test.beforeEach(async ({ page }) => {
  await pretendNative(page, { os: 'windows', arch: 'x86_64' });
  await page.setViewportSize({ width: 1280, height: 720 });
  await openApp(page);
  await openFiles(page, water);
  await expect(page.getByText('Contents')).toBeVisible();
  await page.keyboard.press('Control+f');
  await expect(field(page)).toBeFocused();
});

test('lists matches by page and goes through them with Enter', async ({ page }) => {
  await page.keyboard.type('arsenic');
  await expect(panel(page).getByText('3 matches on 2 pages')).toBeVisible();
  await expect(panel(page).getByRole('heading', { level: 3 })).toHaveText(['Page 2', 'Page 4']);
  await expect(panel(page).getByText('1 page has no text')).toBeVisible();
  await expect(panel(page).getByText(/\(p\. 3\)/)).toBeVisible();
  await expect(
    panel(page).getByRole('button', { name: 'Recognise text on 1 page…' }),
  ).toBeVisible();

  await page.keyboard.press('Enter');
  await expect(panel(page).getByText('1 of 3')).toBeVisible();
  const current = page.locator('.search-marks .current');
  await expect(current).toBeInViewport();
  await expect(pageField(page)).toHaveValue('2');
  // The mark lies exactly on the word.
  const word = await page
    .locator('.textLayer span', { hasText: 'Arsenic levels in ground' })
    .boundingBox();
  const mark = await current.boundingBox();
  if (!word || !mark) throw new Error('nothing is marked');
  expect(Math.abs(mark.x - word.x)).toBeLessThan(2);
  expect(Math.abs(mark.y - word.y)).toBeLessThan(4);
  expect(mark.width).toBeLessThan(word.width / 2);

  await page.keyboard.press('Shift+Enter');
  await expect(panel(page).getByText('3 of 3')).toBeVisible();
  await expect(pageField(page)).toHaveValue('4');
  await page.keyboard.press('F3');
  await expect(panel(page).getByText('1 of 3')).toBeVisible();
  await panel(page)
    .getByRole('button', { name: /arsenic limit/ })
    .first()
    .click();
  await expect(panel(page).getByText('2 of 3')).toBeVisible();

  // Marks stay on the words when the zoom changes.
  await page.keyboard.press('Control+-');
  await expect.poll(() => marks(page).count()).toBeGreaterThan(1);

  await field(page).focus();
  await page.keyboard.press('Escape');
  await expect(panel(page)).toBeHidden();
  await expect(marks(page)).toHaveCount(0);
  await expect(page.getByRole('region', { name: /^Pages of/ })).toBeFocused();
});

test('compares exactly, by whole words and over the end of a line', async ({ page }) => {
  await page.keyboard.type('arsenic');
  await expect(panel(page).getByText('3 matches')).toBeVisible();
  await panel(page).getByRole('button', { name: 'Whole word' }).click();
  await expect(panel(page).getByText('2 matches')).toBeVisible();
  await panel(page).getByRole('button', { name: 'Match capital letters and accents' }).click();
  await expect(panel(page).getByText('1 match on 1 page')).toBeVisible();
  await field(page).fill('ground water');
  await expect(panel(page).getByText('1 match on 1 page')).toBeVisible();
  await field(page).fill('nowhere');
  await expect(panel(page).getByText('No matches')).toBeVisible();
});

test('searches all open documents and shows the one that was chosen', async ({ page }) => {
  await openFiles(page, other);
  await expect(page.getByText('More arsenic')).toBeVisible();
  await field(page).fill('arsenic');
  await expect(panel(page).getByText('1 match on 1 page')).toBeVisible();
  await panel(page).getByRole('button', { name: 'Search all open documents (2)' }).click();
  await expect(panel(page).getByText('4 matches on 3 pages')).toBeVisible();
  await panel(page)
    .getByRole('region', { name: 'Water.pdf' })
    .getByRole('button', { name: /limit Arsenical compounds/ })
    .last()
    .click();
  await expect(page).toHaveTitle('Water.pdf • PhReader');
  await expect(panel(page).getByText('3 of 4')).toBeVisible();
  await expect(page.locator('.search-marks .current')).toBeInViewport();
});

for (const scheme of /** @type {const} */ (['light', 'dark'])) {
  test(`search has no accessibility problems in the ${scheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await field(page).fill('arsenic');
    await page.keyboard.press('Enter');
    await expect(panel(page).getByText('1 of 3')).toBeVisible();
    const result = await new AxeBuilder({ page }).analyze();
    expect(result.violations).toEqual([]);
  });
}

test('the field stays in view while going through many matches', async ({ page }) => {
  await page.setViewportSize({ width: 1102, height: 720 });
  const pages = Array.from({ length: 40 }, () => ({ lines: ['Ground water'] }));
  await openFiles(page, { name: 'Many.pdf', bytes: makePdf({ pages }) });
  await field(page).fill('water');
  await expect(panel(page).getByText('40 matches on 40 pages')).toBeVisible();
  // From the first match around to the last one, at the end of the list.
  await field(page).press('Enter');
  await expect(panel(page).getByText('1 of 40')).toBeVisible();
  await field(page).press('Shift+Enter');
  await expect(panel(page).getByText('40 of 40')).toBeInViewport({ ratio: 1 });
  await expect(field(page)).toBeInViewport({ ratio: 1 });
  await expect(panel(page).locator('[aria-current]')).toBeInViewport({ ratio: 1 });
});

test('the system does not suggest or correct words in the field', async ({ page }) => {
  await expect(field(page)).toHaveAttribute('autocorrect', 'off');
  await expect(field(page)).toHaveAttribute('spellcheck', 'false');
});

test('finds comments and their answers when that is wished', async ({ page }) => {
  await page.evaluate(() => {
    const mark = {
      id: 'note',
      object: null,
      page: 4,
      turns: 0,
      kind: 'note',
      rect: [300, 300, 320, 320],
      quads: [],
      strokes: [],
      line: null,
      color: '#ffe36e',
      width: 0,
      fill: null,
      font: 'sans',
      isBold: false,
      isItalic: false,
      image: null,
      fontSize: 0,
      lines: [],
      textWidth: 0,
      text: 'Is this limit for arsenic still valid?',
      author: 'Mira',
      created: '',
      replies: [{ id: 'reply', author: 'Omar', created: '', text: 'The arsenic limit is new.' }],
      isResolved: false,
      isLocked: false,
    };
    /** @type {any} */ (window).nativeReadings['Water.pdf'] = { marks: [mark] };
  });
  await page.keyboard.type('arsenic limit');
  await expect(panel(page).getByText('1 match on 1 page')).toBeVisible();
  await panel(page).getByRole('button', { name: 'Search comments too' }).click();
  await expect(panel(page).getByText('2 matches on 1 page')).toBeVisible();
  await panel(page)
    .getByRole('button', { name: /^In a comment: The arsenic limit is new/ })
    .click();
  await expect(pageField(page)).toHaveValue('4');
  await expect(page.locator('.comment-matches .current')).toBeInViewport();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  // Only words on the pages can be marked for redaction.
  await page.keyboard.press('Control+6');
  await expect(panel(page).getByRole('button', { name: 'Mark 1 result' })).toBeVisible();
});
