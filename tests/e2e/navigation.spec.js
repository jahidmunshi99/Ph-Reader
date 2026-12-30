/**
 * @file Finding the way in a document: navigator, quick jump, focus column, links, attachments and
 * layers.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { makePdf, numberedPdf } from '../pdf-builder.js';
import { nativeCalls, openApp, openFiles, pretendNative } from './native-mock.js';

/** @typedef {import('@playwright/test').Page} Page */

const book = {
  name: 'Book.pdf',
  bytes: makePdf({
    pages: Array.from({ length: 14 }, (_, index) => ({ lines: [`Page ${index + 1} of the book`] })),
    outline: [
      { title: 'Foreword', page: 2 },
      {
        title: 'Findings',
        page: 3,
        children: [
          { title: 'Indicators', page: 5 },
          { title: 'Supply zones', page: 7 },
        ],
      },
      { title: 'Works', page: 9 },
    ],
  }),
};
const plain = { name: 'Plain.pdf', bytes: numberedPdf(30) };

const pageField = (/** @type {Page} */ page) => page.getByRole('textbox', { name: /^Page, of/ });
const pages = (/** @type {Page} */ page) => page.getByRole('region', { name: /^Pages of/ });
const tree = (/** @type {Page} */ page) => page.getByRole('tree', { name: 'Headings and pages' });
const row = (/** @type {Page} */ page, /** @type {string | RegExp} */ name) =>
  tree(page).getByRole('treeitem', { name });

/**
 * Opens a file and the navigator.
 *
 * @param {Page} page The page.
 * @param {import('./native-mock.js').TestFile} file The file.
 */
async function openWithNavigator(page, file) {
  await openFiles(page, file);
  await expect(page.getByText(/^Page 1 of/).first()).toBeVisible();
  await page.getByRole('button', { name: 'Navigator', exact: true }).click();
  await expect(tree(page)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await pretendNative(page, { os: 'windows', arch: 'x86_64' });
  await page.setViewportSize({ width: 1280, height: 720 });
  await openApp(page);
});

test('the navigator lists headings with their pages and goes there', async ({ page }) => {
  await openWithNavigator(page, book);
  await expect(row(page, 'Beginning of the document p. 1')).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(row(page, 'Findings p. 3–8')).toHaveAttribute('aria-expanded', 'false');
  await expect(row(page, 'Works p. 9–14')).toBeVisible();

  await row(page, /^Findings/).click();
  await expect(pageField(page)).toHaveValue('3');
  await expect(row(page, /^Findings/)).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowRight');
  await expect(row(page, /^Findings/)).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('ArrowRight');
  await expect(row(page, 'Page 3')).toBeFocused();
  await expect(row(page, 'Page 3').locator('img')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(row(page, 'Indicators p. 5–6')).toBeFocused();
  await expect(row(page, /^Indicators/)).toHaveAttribute('aria-level', '2');
  await page.keyboard.press('Enter');
  await expect(pageField(page)).toHaveValue('5');
  await page.keyboard.press('ArrowLeft');
  await expect(row(page, /^Findings/)).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(row(page, /^Findings/)).toHaveAttribute('aria-expanded', 'false');
  await expect(row(page, /^Findings/)).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('End');
  await expect(row(page, /^Works/)).toBeFocused();
});

test('the navigator filters, and lists small pages without headings', async ({ page }) => {
  await openWithNavigator(page, book);
  const filter = page.getByRole('searchbox', { name: 'Filter headings and pages' });
  await filter.fill('ZONES');
  await expect(tree(page).getByRole('treeitem')).toHaveText(['Supply zonesp. 7–8']);
  await filter.fill('12');
  await row(page, 'Page 12').click();
  await expect(pageField(page)).toHaveValue('12');
  await filter.fill('nothing');
  await expect(page.getByText('No heading or page matches “nothing”')).toBeVisible();

  await openFiles(page, plain);
  await expect(tree(page).getByRole('treeitem')).toHaveCount(30);
  await expect(row(page, /^Page 1$/).locator('img')).toBeVisible();
  await expect(row(page, 'Page 30').locator('img')).toHaveCount(0);
  await pageField(page).fill('30');
  await page.keyboard.press('Enter');
  await expect(row(page, 'Page 30')).toBeInViewport();
  await expect(row(page, 'Page 30').locator('img')).toBeVisible();
});

test('in a small window the navigator lies over the page and closes after a jump', async ({
  page,
}) => {
  await page.setViewportSize({ width: 960, height: 600 });
  await openWithNavigator(page, book);
  expect((await pages(page).boundingBox())?.width).toBeGreaterThan(800);
  await row(page, /^Works/).click();
  await expect(tree(page)).toBeHidden();
  await expect(pages(page)).toBeFocused();
  await expect(pageField(page)).toHaveValue('9');
});

test('quick jump goes to a page or a heading', async ({ page }) => {
  await openFiles(page, book);
  await expect(page.getByText('Page 1 of the book')).toBeVisible();
  const field = page.getByRole('combobox', { name: 'Go to page or heading' });
  await page.keyboard.press('Control+g');
  await expect(field).toBeFocused();
  await page.keyboard.type('6');
  await expect(page.getByRole('option', { selected: true })).toHaveAccessibleName('Page 6');
  await page.keyboard.press('Enter');
  await expect(field).toBeHidden();
  await expect(pageField(page)).toHaveValue('6');
  await expect(pages(page)).toBeFocused();

  await page.keyboard.press('Control+g');
  await expect(page.getByRole('option', { selected: true })).toHaveText('Indicators5');
  await page.keyboard.type('works');
  await page.keyboard.press('Enter');
  await expect(pageField(page)).toHaveValue('9');

  await page.keyboard.press('Control+g');
  await page.keyboard.type('nowhere');
  await expect(page.getByText('No heading or page matches')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(field).toBeHidden();
  await expect(pageField(page)).toHaveValue('9');
});

test('the focus column has a progress line that can be used with keys and mouse', async ({
  page,
}) => {
  await openFiles(page, book);
  await expect(page.getByText('Page 1 of the book')).toBeVisible();
  await page.getByRole('button', { name: 'Focus column' }).click();
  const line = page.getByRole('slider', { name: 'Place in the document' });
  await expect(line).toHaveAttribute('aria-valuetext', 'Page 1 of 14, Beginning of the document');
  await line.focus();
  await page.keyboard.press('End');
  await expect(pageField(page)).toHaveValue('14');
  await expect(line).toHaveAttribute('aria-valuetext', 'Page 14 of 14, Works');
  await page.keyboard.press('ArrowUp');
  await expect(pageField(page)).toHaveValue('13');
  const box = await line.boundingBox();
  if (!box) throw new Error('no line');
  await page.mouse.click(box.x + box.width / 2, box.y + 14);
  await expect(pageField(page)).toHaveValue('1');
  // "Fit width" leaves room for the column, so nothing has to be scrolled sideways.
  await page.getByRole('button', { name: 'Fit width' }).click();
  expect(await pages(page).evaluate((area) => area.scrollWidth - area.clientWidth)).toBe(0);
});

test('a link asks first and shows its real address', async ({ page, context }) => {
  const bytes = makePdf({
    pages: [{ lines: ['Your bank'], link: 'https://example.com/trap?a=1' }],
  });
  await openFiles(page, { name: 'Link.pdf', bytes });
  const link = page.locator('.annotationLayer a');
  await expect(link).toHaveAttribute('title', 'https://example.com/trap?a=1');
  const opened = async () => (await nativeCalls(page)).filter((c) => c.command === 'open_link');
  await link.click({ button: 'middle' });
  await link.click();
  const dialog = page.getByRole('dialog', { name: 'Open this link?' });
  await expect(dialog.getByText('https://example.com/trap?a=1')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  expect(await opened()).toEqual([]);
  await link.click();
  await dialog.getByRole('button', { name: 'Open link' }).click();
  await expect(dialog).toBeHidden();
  expect(await opened()).toMatchObject([{ args: { url: 'https://example.com/trap?a=1' } }]);
  expect(context.pages()).toHaveLength(1);
});

test('attachments are only saved, and layers can be hidden', async ({ page }) => {
  const bytes = makePdf({
    pages: [{ lines: ['Text on a layer'], layer: 'Supply zones' }],
    attachments: [{ name: 'zone-results.csv', text: 'zone,result' }],
  });
  await openFiles(page, { name: 'Extras.pdf', bytes });
  await expect(page.getByText('Text on a layer')).toBeVisible();
  await page.getByRole('button', { name: 'Attachments and layers' }).click();
  const panel = page.getByRole('complementary', { name: 'Document' });
  await expect(panel.getByText('Attachments never open automatically')).toBeVisible();
  await expect(panel.getByText('0.1 kB')).toBeVisible();
  await panel.getByRole('button', { name: 'Save zone-results.csv…' }).click();
  await expect(panel.getByText('zone-results.csv was saved')).toBeVisible();
  const saved = (await nativeCalls(page)).find((c) => c.command === 'save_attachment');
  expect(Buffer.from(Object.values(saved?.args ?? {})).toString()).toBe('zone,result');

  const ink = () =>
    page
      .locator('.page canvas')
      .first()
      .evaluate((element) => {
        const canvas = /** @type {HTMLCanvasElement} */ (element);
        const { data } = /** @type {CanvasRenderingContext2D} */ (
          canvas.getContext('2d')
        ).getImageData(0, 0, canvas.width, canvas.height);
        return data.some((value, index) => index % 4 === 0 && value < 128 && data[index + 3]);
      });
  await expect.poll(ink).toBe(true);
  const layer = panel.getByRole('switch', { name: 'Supply zones' });
  await layer.click();
  await expect(layer).toHaveAttribute('aria-checked', 'false');
  await expect.poll(ink).toBe(false);
});

for (const scheme of /** @type {const} */ (['light', 'dark'])) {
  test(`navigation has no accessibility problems in the ${scheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await openWithNavigator(page, book);
    await row(page, /^Foreword/).click();
    await page.keyboard.press('ArrowRight');
    await page.getByRole('button', { name: 'Attachments and layers' }).click();
    await page.getByRole('button', { name: 'Focus column' }).click();
    await page.keyboard.press('Control+g');
    await expect(page.getByRole('combobox')).toBeFocused();
    const result = await new AxeBuilder({ page }).analyze();
    expect(result.violations).toEqual([]);
  });
}
