/**
 * @file The interface starts, shows its texts and has no accessibility problems axe can find.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('starts without accessibility problems', async ({ page }) => {
  /** @type {string[]} */
  const failures = [];
  page.on('pageerror', (error) => failures.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Ph Reader' })).toBeVisible();
  await expect(page.getByRole('alert')).toBeVisible();
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations).toEqual([]);
  expect(failures).toEqual([]);
});
