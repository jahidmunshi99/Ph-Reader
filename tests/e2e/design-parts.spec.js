/**
 * @file The design parts in a real browser: accessibility in every theme, the keyboard, and what
 * the parts say about themselves.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { fadedIn } from './fade.js';

const GALLERY = 'http://localhost:1420/tests/gallery/';

for (const theme of ['light', 'dark', 'high-contrast']) {
  test(`has no accessibility problems in the ${theme} theme`, async ({ page }) => {
    await page.goto(`${GALLERY}?theme=${theme}`);
    await expect(page.getByRole('heading', { name: 'Design parts' })).toBeVisible();
    const closed = await new AxeBuilder({ page }).analyze();
    expect(closed.violations).toEqual([]);

    await page.getByRole('button', { name: 'Save copy…' }).click();
    await expect(page.getByRole('dialog', { name: 'Save as a copy?' })).toBeVisible();
    await fadedIn(page.getByRole('dialog', { name: 'Save as a copy?' }));
    const open = await new AxeBuilder({ page }).analyze();
    expect(open.violations).toEqual([]);
  });
}

test('an unavailable button can be reached, tells why and does nothing', async ({ page }) => {
  await page.goto(GALLERY);
  const button = page.getByRole('button', { name: 'Export' });
  await page.keyboard.press('Tab');
  while (!(await button.evaluate((element) => element === document.activeElement))) {
    await page.keyboard.press('Tab');
  }
  await expect(page.getByRole('tooltip')).toHaveText('Open a document first');
  await expect(button).toHaveAttribute('aria-disabled', 'true');
  await expect(button).toHaveAccessibleDescription('Open a document first');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Pressed 0 times')).toBeVisible();
});

test('a dialog takes the focus and gives it back', async ({ page }) => {
  await page.goto(GALLERY);
  const opener = page.getByRole('button', { name: 'Save copy…' });
  await opener.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test('choices work with the keyboard and say what is chosen', async ({ page }) => {
  await page.goto(GALLERY);
  await page.getByRole('radio', { name: 'Balanced' }).last().focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('button', { name: 'Page view' })).toHaveText('Best');

  await page.getByRole('switch', { name: 'Remember recent files' }).focus();
  await page.keyboard.press('Space');
  await expect(page.getByRole('checkbox', { name: 'Keep bookmarks' })).not.toBeChecked();
  await expect(page.getByText('Off', { exact: true })).toBeVisible();
});

test('a field with an error says what is wrong', async ({ page }) => {
  await page.goto(GALLERY);
  const field = page.getByRole('textbox', { name: 'Page' });
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(field).toHaveAccessibleDescription('This file has 48 pages.');
});
