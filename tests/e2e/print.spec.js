/**
 * @file The print dialog: what the printer of Windows gets, and what the print window of the system
 * gets. Real printers and windows are tested in Rust, in CI and by hand.
 */
import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { fadedIn } from './fade.js';
import { makePdf } from '../pdf-builder.js';
import { chooseFiles, nativeCalls, openApp, pretendNative } from './native-mock.js';

/** @typedef {import('@playwright/test').Page} Page */

const mixed = {
  name: 'Mixed.pdf',
  bytes: makePdf({
    pages: [
      { lines: ['Tall one'] },
      { lines: ['Wide'], size: [792, 612] },
      { lines: ['Tall two'] },
      { lines: ['Small'], size: [200, 300] },
    ],
  }),
};

/**
 * Starts the app with the document.
 *
 * @param {Page} page The page.
 * @param {'windows' | 'macos'} os The system.
 * @param {{ name: string, bytes: Buffer }} [file] The document.
 */
async function start(page, os, file = mixed) {
  await pretendNative(page, { os, arch: 'x86_64' });
  await page.addInitScript(() => {
    const target = /** @type {any} */ (window);
    target.printed = 0;
    target.print = () => target.printed++;
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await openApp(page);
  await chooseFiles(page, [file]);
  // On macOS the menu of the system has the shortcuts.
  await page.getByRole('button', { name: 'Open file…' }).first().click();
  await expect(page.locator('.page canvas').first()).toBeVisible();
}

const dialogOf = (/** @type {Page} */ page) => page.getByRole('dialog', { name: 'Print' });
const printed = (/** @type {Page} */ page) =>
  page.evaluate(() => /** @type {any} */ (window).printed);
const sheets = (/** @type {Page} */ page) =>
  page.evaluate(() => /** @type {any} */ (window).nativeSheets);
// Lets a command answer otherwise.
const answer = (
  /** @type {Page} */ page,
  /** @type {string} */ command,
  /** @type {unknown} */ value,
) =>
  page.evaluate(([command, value]) => {
    const target = /** @type {any} */ (window);
    target.nativeCommands[command] = () => {
      if (value?.code) throw value;
      return value;
    };
  }, /** @type {[string, any]} */ ([command, value]));
const callsOf = async (/** @type {Page} */ page, /** @type {string} */ command) =>
  (await nativeCalls(page)).filter((call) => call.command === command).map(({ args }) => args);

/**
 * Chooses something from a list of the dialog.
 *
 * @param {Page} page The page.
 * @param {string} name The list.
 * @param {string} option The choice.
 */
async function choose(page, name, option) {
  await dialogOf(page)
    .getByRole('button', { name: new RegExp(`${name}$`) })
    .click();
  await page.getByRole('option', { name: option }).click();
}

test('prints all pages on the usual printer', async ({ page }) => {
  await start(page, 'windows');
  await page.getByRole('button', { name: 'Print…' }).click();
  const dialog = dialogOf(page);
  await expect(dialog.getByRole('radio', { name: 'All 4' })).toBeChecked();
  await expect(dialog.getByRole('button', { name: /^Office Laser 2F/ })).toBeVisible();
  await expect(dialog.getByRole('radio', { name: 'Both sides' })).toBeChecked();
  await expect(dialog.getByRole('button', { name: /^Long edge, like a book/ })).toBeVisible();
  await expect(dialog.getByRole('img', { name: 'Preview of page 1 on paper' })).toBeVisible();
  await fadedIn(dialog);
  const { violations } = await new AxeBuilder({ page }).include('[role=dialog]').analyze();
  expect(violations).toEqual([]);

  // Nothing was chosen, so Enter is enough.
  await expect(dialog.getByRole('button', { name: 'Print 4 pages' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  expect(await callsOf(page, 'start_printing')).toEqual([
    {
      ticket: {
        printer: 'Office Laser 2F',
        paper: 9,
        copies: 1,
        sides: 'longEdge',
        isGray: false,
        title: 'Mixed.pdf',
      },
    },
  ]);
  const got = await sheets(page);
  // A4 at 300 dots per inch; the wide page lies on its side.
  expect(got.map((/** @type {any} */ { width, height }) => [width, height])).toEqual([
    [2480, 3508],
    [3508, 2480],
    [2480, 3508],
    [2480, 3508],
  ]);
  expect(got.map((/** @type {any} */ { isTurned }) => isTurned)).toEqual([
    false,
    true,
    false,
    false,
  ]);
  for (const { dark } of got) expect(dark).toBeGreaterThan(500);
  expect(await callsOf(page, 'end_printing')).toEqual([{ job: 1, isStopped: false }]);
  expect(await printed(page)).toBe(0);
});

test('prints a range and keeps the focus where one types', async ({ page }) => {
  await start(page, 'windows');
  await page.keyboard.press('Control+p');
  const dialog = dialogOf(page);
  const field = dialog.getByRole('textbox', { name: 'Page range' });
  await field.click();
  await page.keyboard.type('2-9');
  await expect(dialog.getByText('Use 1 to 4')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Print', exact: true })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await page.keyboard.press('Backspace');
  await page.keyboard.type('3, 4');
  await expect(field).toHaveValue('2-3, 4');
  await expect(dialog.getByRole('radio', { name: 'All 4' })).not.toBeChecked();
  await expect(field).toBeFocused();
  await expect(dialog.getByText('Page 1 / 3')).toBeVisible();
  await dialog.getByRole('button', { name: 'Next' }).click();
  await expect(dialog.getByRole('img', { name: 'Preview of page 3 on paper' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Print 3 pages' }).click();
  await expect(dialog).toBeHidden();
  expect(await sheets(page)).toHaveLength(3);
});

test('uses the choices for paper, size and copies', async ({ page }) => {
  await start(page, 'windows');
  await page.keyboard.press('Control+p');
  const dialog = dialogOf(page);
  await choose(page, 'Paper', 'A5 · 148 × 210 mm');
  await choose(page, 'Pages per sheet', '2');
  await expect(dialog.getByText('Several pages on a sheet are always fitted.')).toBeVisible();
  await expect(dialog.getByText('Sheet 1 / 2')).toBeVisible();
  await expect(dialog.getByRole('img', { name: 'Preview of pages 1–2 on paper' })).toBeVisible();
  await dialog.getByRole('radio', { name: 'One side' }).click();
  await expect(dialog.getByRole('button', { name: /Flip on$/ })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'One copy more' }).click();
  await dialog.getByText('Print in black and white').click();
  await dialog.getByRole('button', { name: 'Print 4 pages' }).click();
  await expect(dialog).toBeHidden();
  const [{ ticket }] = await callsOf(page, 'start_printing');
  expect(ticket).toMatchObject({ paper: 11, copies: 2, sides: 'one', isGray: true });
  // The printer makes the copies.
  expect(await sheets(page)).toHaveLength(2);
});

test('an empty range is all pages again, and paper can be turned over the short edge', async ({
  page,
}) => {
  await start(page, 'windows');
  await page.keyboard.press('Control+p');
  const dialog = dialogOf(page);
  const field = dialog.getByRole('textbox', { name: 'Page range' });
  await field.fill('2');
  await expect(dialog.getByRole('button', { name: 'Print 1 page' })).toBeVisible();
  await field.fill('');
  await expect(dialog.getByRole('radio', { name: 'All 4' })).toBeChecked();
  await field.fill('3');
  await dialog.getByText('Current (1)').click();
  await expect(field).toHaveValue('');
  await choose(page, 'Flip on', 'Short edge, like a wall calendar');
  await dialog.getByRole('button', { name: 'Print 1 page' }).click();
  await expect(dialog).toBeHidden();
  expect((await callsOf(page, 'start_printing'))[0].ticket.sides).toBe('shortEdge');
});

test('begins with the choices of Settings', async ({ page }) => {
  await start(page, 'windows');
  await page.keyboard.press('Control+,');
  await page
    .getByRole('navigation', { name: 'Sections of Settings' })
    .getByRole('button', { name: 'Print' })
    .click();
  await expect(page.getByRole('heading', { name: 'Print' })).toBeFocused();
  const pick = async (/** @type {string} */ name, /** @type {string} */ option) => {
    await page.getByRole('button', { name: new RegExp(`${name}$`) }).click();
    await page.getByRole('option', { name: option }).click();
  };
  await pick('One side or both sides', 'One side');
  await pick('Paper', 'A5 · 148 × 210 mm');
  await pick('Pages per sheet', '4');
  await pick('Comments', 'Document only');
  await page.getByRole('button', { name: 'One copy more' }).click();
  await page.locator('label').filter({ hasText: /^Off$/ }).click();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);

  await page.keyboard.press('Control+Tab');
  await page.keyboard.press('Control+p');
  const dialog = dialogOf(page);
  await expect(dialog.getByRole('radio', { name: 'One side' })).toBeChecked();
  await expect(dialog.getByRole('button', { name: /^A5/ })).toBeVisible();
  await dialog.getByRole('button', { name: 'Print 4 pages' }).click();
  await expect(dialog).toBeHidden();
  const [{ ticket }] = await callsOf(page, 'start_printing');
  expect(ticket).toMatchObject({ paper: 11, copies: 2, sides: 'one', isGray: true });
  expect(await sheets(page)).toHaveLength(1);

  // Another printer that is chosen in Settings, and one side is all that it can do.
  await page.keyboard.press('Control+,');
  await pick('Printer', 'Old Inkjet');
  await pick('One side or both sides', 'Both sides, flipped on the long edge');
  await page.keyboard.press('Control+Tab');
  await page.keyboard.press('Control+p');
  await expect(dialog.getByRole('button', { name: /^Old Inkjet/ })).toBeVisible();
  await dialog.getByRole('button', { name: 'Print 4 pages' }).click();
  await expect(dialog).toBeHidden();
  const last = (await callsOf(page, 'start_printing')).at(-1).ticket;
  expect(last).toMatchObject({ printer: 'Old Inkjet', sides: 'one' });
});

test('makes copies itself for a printer that cannot', async ({ page }) => {
  await start(page, 'windows');
  await page.evaluate(() => {
    const target = /** @type {any} */ (window);
    const describe = target.nativeCommands.describe_printer;
    target.nativeCommands.describe_printer = (/** @type {any} */ args) => ({
      ...describe(args),
      mostCopies: 1,
    });
  });
  await page.keyboard.press('Control+p');
  const dialog = dialogOf(page);
  await dialog.getByText('Current (1)').click();
  await dialog.getByRole('button', { name: 'One copy more' }).click();
  await dialog.getByRole('button', { name: 'Print 1 page' }).click();
  await expect(dialog).toBeHidden();
  expect((await callsOf(page, 'start_printing'))[0].ticket.copies).toBe(1);
  // On both sides, so the back of the first copy stays empty.
  const got = await sheets(page);
  expect(got.map((/** @type {any} */ { width }) => width)).toEqual([2480, 1, 2480]);
  expect(got[1].dark).toBe(0);
});

test('prints in the real size, without comments and without colours', async ({ page }) => {
  const bytes = makePdf({
    pages: [{ lines: ['Words'], size: [300, 420], hasComment: true }],
  });
  await start(page, 'windows', { name: 'Comment.pdf', bytes });
  const print = async (/** @type {() => Promise<void>} */ prepare) => {
    await page.keyboard.press('Control+p');
    await prepare();
    await dialogOf(page).getByRole('button', { name: 'Print 1 page' }).click();
    await expect(dialogOf(page)).toBeHidden();
    return (await sheets(page)).at(-1);
  };
  const fitted = await print(async () => {});
  const actual = await print(() => dialogOf(page).getByText('Actual size').click());
  const custom = await print(async () => {
    await dialogOf(page).getByText('Custom %').click();
    const field = dialogOf(page).getByRole('textbox', { name: 'Percent of the actual size' });
    await field.fill('150');
    await field.press('Tab');
  });
  expect(actual.dark).toBeLessThan(custom.dark);
  expect(custom.dark).toBeLessThan(fitted.dark);

  expect(fitted.isGray).toBe(false);
  const gray = await print(() => dialogOf(page).getByText('Print in black and white').click());
  expect(gray.isGray).toBe(true);
  // The comment is the only thing with a colour.
  const without = await print(() => choose(page, 'Print', 'Document only'));
  expect(without.isGray).toBe(true);
  expect(without.dark).toBeGreaterThan(500);
});

test('helps when there is no printer', async ({ page }) => {
  await start(page, 'windows');
  await answer(page, 'list_printers', []);
  await page.keyboard.press('Control+p');
  const dialog = dialogOf(page);
  await expect(dialog.getByText('Windows has no printer set up')).toBeVisible();
  await fadedIn(dialog);
  const { violations } = await new AxeBuilder({ page }).include('[role=dialog]').analyze();
  expect(violations).toEqual([]);
  await expect(dialog.getByRole('button', { name: 'Print 4 pages' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await dialog.getByRole('button', { name: 'Open Windows Settings' }).click();
  await expect.poll(() => callsOf(page, 'open_printer_settings')).toHaveLength(1);
  await answer(page, 'list_printers', [{ name: 'New one', isDefault: false, state: 'needsHelp' }]);
  await dialog.getByRole('button', { name: 'Check again' }).click();
  await expect(dialog.getByRole('button', { name: /^New one/ })).toBeVisible();
  await expect(dialog.getByText('Needs attention')).toBeVisible();
  await expect(dialog.getByText('This printer prints one side only')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Print 4 pages' })).not.toHaveAttribute(
    'aria-disabled',
  );
});

test('says when a printer fails, and goes back after a cancelled question', async ({ page }) => {
  await start(page, 'windows');
  await page.keyboard.press('Control+p');
  const dialog = dialogOf(page);
  const button = dialog.getByRole('button', { name: 'Print 4 pages' });
  await answer(page, 'print_sheet', { code: 'PRINTER_FAILED', message: 'out of paper' });
  await button.click();
  await expect(dialog.getByText('The pages were not printed')).toBeVisible();
  await expect(dialog.getByText('The printer did not take the document.')).toBeVisible();
  expect(await callsOf(page, 'end_printing')).toEqual([{ job: 1, isStopped: true }]);

  // "Microsoft Print to PDF" asks where to save, and the person can cancel that.
  await answer(page, 'start_printing', null);
  await button.click();
  await expect(dialog.getByText('The pages were not printed')).toBeHidden();
  await expect(button).toBeVisible();

  await answer(page, 'describe_printer', { code: 'PRINTER_FAILED', message: 'gone' });
  await choose(page, 'Printer', 'Old Inkjet');
  await expect(dialog.getByText('The printer does not answer')).toBeVisible();
  await expect(button).toHaveAttribute('aria-disabled', 'true');
});

test('stops when the dialog is closed', async ({ page }) => {
  await start(page, 'windows');
  await page.evaluate(() => {
    const target = /** @type {any} */ (window);
    target.nativeCommands.print_sheet = () =>
      new Promise((resolve) => {
        target.letGo = () => resolve(null);
      });
  });
  await page.keyboard.press('Control+p');
  const dialog = dialogOf(page);
  await dialog.getByRole('button', { name: 'Print 4 pages' }).click();
  await expect(dialog.getByText('Sending 0 of 4 to the printer')).toBeVisible();
  await expect.poll(() => callsOf(page, 'print_sheet')).toHaveLength(1);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await page.evaluate(() => /** @type {any} */ (window).letGo());
  await expect.poll(() => callsOf(page, 'end_printing')).toEqual([{ job: 1, isStopped: true }]);
  expect(await callsOf(page, 'print_sheet')).toHaveLength(1);
});

test('can use the print dialog of Windows instead', async ({ page, browserName }) => {
  await start(page, 'windows');
  await page.keyboard.press('Control+p');
  const dialog = dialogOf(page);
  await dialog.getByRole('button', { name: 'Use the Windows print dialog…' }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => printed(page)).toBe(1);
  expect(await callsOf(page, 'start_printing')).toEqual([]);
  const pages = page.locator('#print-pages > div');
  await expect(pages).toHaveCount(4);
  await expect(pages.first()).toBeHidden();

  if (browserName === 'chromium') {
    const paper = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
    const sizes = [...paper.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)];
    expect(sizes.map(([, width, height]) => [width, height].map(Number).map(Math.round))).toEqual([
      [595, 842],
      [842, 595],
      [595, 842],
      [595, 842],
    ]);
  }

  // The pictures go away when the window is used again.
  await page.keyboard.press('Escape');
  await expect(pages).toHaveCount(0);
});

test('chooses the paper for the print window of macOS', async ({ page }) => {
  await start(page, 'macos');
  await answer(page, 'window_paper', { width: 612, height: 792 });
  await page.getByRole('button', { name: 'Print…' }).click();
  const dialog = dialogOf(page);
  await expect(dialog.getByRole('button', { name: /^Letter · 216 × 279 mm/ })).toBeVisible();
  await expect(dialog.getByText('Next: the print window of the system')).toBeVisible();
  await expect(dialog.getByText('Copies', { exact: true })).toHaveCount(0);
  await fadedIn(dialog);
  const { violations } = await new AxeBuilder({ page }).include('[role=dialog]').analyze();
  expect(violations).toEqual([]);
  await choose(page, 'Orientation', 'Landscape');
  await dialog.getByRole('button', { name: 'Print 4 pages…' }).click();
  await expect.poll(() => printed(page)).toBe(1);
  expect(await callsOf(page, 'window_paper')).toEqual([
    { paper: null },
    { paper: { width: 792, height: 612 } },
  ]);
  expect(await callsOf(page, 'list_printers')).toEqual([]);
  await expect(page.locator('#print-pages > div')).toHaveCount(4);
});

test('does not print what the author has forbidden', async ({ page }) => {
  const bytes = await readFile('tests/fixtures/owner-password-is-owner.pdf');
  await start(page, 'windows', { name: 'Limits.pdf', bytes });
  await page.keyboard.press('Control+p');
  const dialog = dialogOf(page);
  await expect(dialog.getByText('This file does not allow printing')).toBeVisible();
  await expect(dialog.getByRole('button', { name: /^Print/ })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Use the Windows print dialog…' })).toHaveCount(
    0,
  );
});
