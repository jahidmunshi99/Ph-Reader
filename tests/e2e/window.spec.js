/**
 * @file The main window in a real browser: its parts, the keyboard, small windows and accessibility.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { fadedIn } from './fade.js';
import { nativeCalls, openApp, pretendNative, openSettings } from './native-mock.js';

const windows = /** @type {const} */ ({ os: 'windows', arch: 'x86_64' });
const mac = /** @type {const} */ ({ os: 'macos', arch: 'aarch64' });

const toolList = (/** @type {import('@playwright/test').Page} */ page) =>
  page.getByRole('navigation', { name: 'Tools for this document' });

test.describe('on Windows', () => {
  test.beforeEach(async ({ page }) => {
    await pretendNative(page, windows);
    await openApp(page);
    await expect(page.getByRole('heading', { name: 'Welcome to PhReader' })).toBeVisible();
  });

  test('every workspace opens, says it needs a file and is spoken', async ({ page }) => {
    const names = ['Read', 'Review', 'Edit', 'Organize', 'Protect', 'Process'];
    for (const [index, name] of names.entries()) {
      await page.keyboard.press(`Control+${index + 2}`);
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
      await expect(page.getByText(`Open a file to use ${name}`)).toBeVisible();
      await expect(page.getByRole('status')).toHaveText(`${name} is open`);
      if (['Review', 'Edit', 'Organize', 'Protect'].includes(name)) {
        await expect(toolList(page).getByRole('button', { name })).toHaveAttribute(
          'aria-current',
          'page',
        );
      }
      await expect(page).toHaveTitle(`${name} • PhReader`);
    }
  });

  test('the logo goes to Home', async ({ page }) => {
    await page.keyboard.press('Control+2');
    await expect(page.getByText('Open a file to use Read')).toBeVisible();
    await page.getByRole('button', { name: 'Go to Home' }).click();
    await expect(page.getByRole('heading', { name: 'Welcome to PhReader' })).toBeVisible();
  });

  test('Home and Tools are always in the tab row', async ({ page }) => {
    const row = page.getByRole('toolbar', { name: 'Open tabs' });
    const home = row.getByRole('button', { name: 'Home' });
    const tools = row.getByRole('button', { name: 'Tools' });
    await expect(home).toHaveAttribute('aria-current', 'page');
    await tools.click();
    await expect(page.getByRole('heading', { name: 'Tools' })).toBeVisible();
    await expect(tools).toHaveAttribute('aria-current', 'page');
    await expect(home).not.toHaveAttribute('aria-current');
    await expect(page).toHaveTitle('Tools • PhReader');
    await page.getByRole('button', { name: 'Combine files' }).click();
    await expect(page.getByText('Open a file to use Organize')).toBeVisible();
    await expect(tools).not.toHaveAttribute('aria-current');
    await home.click();
    await expect(page.getByRole('heading', { name: 'Welcome to PhReader' })).toBeVisible();
  });

  test('the menu bar works with the keyboard alone', async ({ page }) => {
    const jobs = page.getByRole('button', { name: 'Jobs' });
    await jobs.focus();
    await page.keyboard.press('Alt');
    await expect(page.getByRole('menuitem', { name: 'File' })).toBeFocused();
    await page.keyboard.press('Alt');
    await expect(jobs).toBeFocused();

    await page.keyboard.press('F10');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('menuitem', { name: 'View' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('menu', { name: 'View' })).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByRole('menu', { name: 'Edit' })).toBeVisible();
    await expect(page.getByRole('menu')).toHaveCount(1);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page.getByText('Open a file to use Read')).toBeVisible();
    await expect(page.getByRole('menu')).toHaveCount(0);
    await expect(jobs).toBeFocused();
  });

  test('the menu bar also works while Alt is held', async ({ page }) => {
    await page.getByRole('heading', { name: 'Recent' }).click();
    await page.keyboard.down('Alt');
    await page.keyboard.press('ArrowRight');
    const file = page.getByRole('menuitem', { name: 'File' });
    await expect(file).toBeFocused();
    await expect(file).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('menuitem', { name: 'Edit' })).toBeFocused();
    await page.keyboard.up('Alt');
    await expect(page.getByRole('menuitem', { name: 'Edit' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('menu', { name: 'Edit' })).toBeVisible();
  });

  test('a command that cannot be used can be reached in the menu and does nothing', async ({
    page,
  }) => {
    await page.getByRole('menuitem', { name: 'Edit' }).click();
    const item = page.getByRole('menu').getByRole('menuitem').first();
    await page.keyboard.press('Home');
    await expect(item).toBeFocused();
    await expect(item).toHaveAttribute('aria-disabled', 'true');
    await expect(item).toContainText('Nothing to undo');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menu')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);
  });

  test('moving the mouse along the open menu bar changes the menu', async ({ page }) => {
    await page.getByRole('menuitem', { name: 'File' }).click();
    await page.getByRole('menuitem', { name: 'Help' }).hover();
    await expect(page.getByRole('menu', { name: 'Help' })).toBeVisible();
    await expect(page.getByRole('menu')).toHaveCount(1);
    await page.getByRole('menuitem', { name: 'About PhReader' }).click();
    const about = page.getByRole('dialog', { name: 'About PhReader' });
    await expect(about).toContainText('0.1.0');
    await expect(about.locator('img')).not.toHaveJSProperty('naturalWidth', 0);
    await expect(about).toContainText('Windows (x86_64)');
    await expect(about).toContainText('Not signed yet');
    await expect(about).toContainText('© 2026');
  });

  test('the command palette finds, explains and runs commands', async ({ page }) => {
    await page.keyboard.press('Control+2');
    await page.keyboard.press('Control+k');
    const field = page.getByRole('searchbox', { name: 'Search commands' });
    await expect(field).toBeFocused();
    await page.keyboard.type('zoom');
    const zoomIn = page.getByRole('option', { name: /Zoom in/ });
    await expect(zoomIn).toContainText('Open a document first');
    await page.keyboard.press('Enter');
    await expect(field).toBeVisible();
    await field.fill('');
    await page.keyboard.press('Backspace');
    await expect(page.getByText('Backspace removes the scope')).toBeHidden();
    await page.keyboard.type('organ');
    await page.keyboard.press('Enter');
    await expect(page.getByText('Open a file to use Organize')).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.keyboard.press('Control+k');
    await page.keyboard.type('xyz');
    await expect(page.getByText('No command matches “xyz”')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('All tools opens the palette in the middle, and it stays there', async ({ page }) => {
    await page.getByRole('button', { name: 'All tools' }).click();
    const palette = page.getByRole('dialog', { name: 'Search commands' });
    const middle = async () => {
      const box = await palette.boundingBox();
      const size = page.viewportSize();
      if (!box || !size) throw new Error('nothing to measure');
      return [box.x + box.width / 2 - size.width / 2, box.y + box.height / 2 - size.height / 2];
    };
    for (const text of ['', 'zoom']) {
      await page.keyboard.type(text);
      for (const distance of await middle()) expect(Math.abs(distance)).toBeLessThan(2);
    }
  });

  test('Jobs opens and closes in the right panel', async ({ page }) => {
    const jobs = page.getByRole('button', { name: 'Jobs' });
    await jobs.click();
    await expect(jobs).toHaveAttribute('aria-pressed', 'true');
    const panel = page.getByRole('complementary', { name: 'Jobs' });
    await panel.getByRole('button', { name: 'Close' }).click();
    await expect(panel).toBeHidden();
  });

  test('Settings opens in its own tab, which can be closed', async ({ page }) => {
    await page.keyboard.press('Control+,');
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Welcome to PhReader' })).toBeHidden();
    await expect(page).toHaveTitle('Settings • PhReader');
    const tabs = page.getByRole('toolbar', { name: 'Open tabs' });
    const settings = tabs
      .getByRole('button', { name: 'Settings', exact: true })
      .filter({ hasText: 'Settings' });
    await expect(settings).toHaveAttribute('aria-current', 'page');

    await page.keyboard.press('Control+1');
    await expect(page.getByRole('heading', { name: 'Welcome to PhReader' })).toBeVisible();
    await expect(settings).not.toHaveAttribute('aria-current');
    await page.keyboard.press('Control+Tab');
    await expect(settings).toHaveAttribute('aria-current', 'page');

    await page.keyboard.press('Control+w');
    await expect(page.getByRole('heading', { name: 'Welcome to PhReader' })).toBeVisible();
    await expect(settings).toHaveCount(0);
    await page.keyboard.press('Control+,');
    await tabs.getByRole('button', { name: 'Close Settings' }).click();
    await expect(settings).toHaveCount(0);
  });

  test('Settings changes the theme at once, saves it and can be searched', async ({ page }) => {
    await page.keyboard.press('Control+,');
    await page.getByRole('button', { name: 'Appearance' }).click();
    const themes = page.getByRole('radiogroup', { name: 'Theme' });
    await themes.getByText('Dark', { exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.keyboard.press('Control+f');
    const field = page.getByRole('searchbox', { name: 'Search all settings' });
    await expect(field).toBeFocused();
    await page.keyboard.type('motion');
    await expect(page.getByText('1 setting matches “motion”')).toBeVisible();
    await expect(page.getByRole('radio')).toHaveCount(0);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    await expect(page.getByRole('switch', { name: 'Reduce motion' })).toBeChecked();
    await expect(page.locator('html')).toHaveAttribute('data-reduce-motion');
    await expect
      .poll(async () =>
        (await nativeCalls(page))
          .filter((call) => call.command === 'save_settings')
          .map((call) => call.args.settings),
      )
      .toMatchObject([
        { theme: 'dark', reduceMotion: false },
        { theme: 'dark', reduceMotion: true },
      ]);
  });

  test('Ctrl+/ shows the shortcuts, from the search as well', async ({ page }) => {
    await page.keyboard.press('Control+/');
    const heading = page.getByRole('heading', { name: 'Keyboard shortcuts' });
    await expect(heading).toBeFocused();
    await expect(heading).toBeInViewport();
    const sections = page.getByRole('navigation', { name: 'Sections of Settings' });
    await expect(sections.getByRole('button', { name: 'Keyboard shortcuts' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    await page.keyboard.press('Control+f');
    await page.keyboard.type('zzz');
    await expect(page.getByText('0 settings match “zzz”')).toBeVisible();
    await page.keyboard.press('Control+/');
    await expect(heading).toBeFocused();
  });

  test('F6 goes through the parts of the window and back', async ({ page }) => {
    const at = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('[data-region]')].findIndex((region) =>
          region.contains(document.activeElement),
        ),
      );
    for (const region of [0, 1, 2, 0]) {
      await page.keyboard.press('F6');
      expect(await at()).toBe(region);
    }
    await page.keyboard.press('Shift+F6');
    expect(await at()).toBe(2);
    await page.keyboard.press('Control+3');
    await expect(page.getByText('Open a file to use Review')).toBeVisible();
    await page.keyboard.press('F6');
    await page.keyboard.press('F6');
    await page.keyboard.press('F6');
    await expect(page.getByRole('main').getByRole('button', { name: 'Open file…' })).toBeFocused();
    await page.keyboard.press('F6');
    await expect(toolList(page).locator('..').locator(':focus')).toHaveCount(1);
    await page.keyboard.press('F6');
    expect(await at()).toBe(0);
    await page.keyboard.press('Control+,');
    await page.keyboard.press('F6');
    await expect(page.getByRole('toolbar', { name: 'Open tabs' }).locator(':focus')).toHaveCount(1);
  });

  test('the window buttons reach the native window', async ({ page }) => {
    for (const name of ['Minimize', 'Maximize or restore', 'Close']) {
      await page.getByRole('button', { name, exact: true }).click();
    }
    const commands = (await nativeCalls(page)).map((call) => call.command);
    expect(commands).toEqual(
      expect.arrayContaining([
        'plugin:window|minimize',
        'plugin:window|toggle_maximize',
        'plugin:window|close',
      ]),
    );
  });

  test('everything can be reached in the smallest window', async ({ page }) => {
    await page.setViewportSize({ width: 960, height: 600 });
    for (const name of ['Home', 'Tools', 'Jobs', 'Settings']) {
      await expect(page.getByRole('navigation').getByRole('button', { name })).toBeInViewport({
        ratio: 1,
      });
    }
    await expect(page.getByRole('menuitem', { name: 'Help' })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('button', { name: 'Search commands' })).toBeInViewport({
      ratio: 1,
    });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });

  for (const scheme of /** @type {const} */ (['light', 'dark'])) {
    test(`has no accessibility problems in the ${scheme} theme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
      const check = async (/** @type {string[]} */ ...without) => {
        const result = await new AxeBuilder({ page }).disableRules(without).analyze();
        expect(result.violations).toEqual([]);
      };
      await check();
      await page.getByRole('button', { name: 'Tools', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Tools' })).toBeVisible();
      await check();
      await openSettings(page, 'Appearance');
      await expect(page.getByRole('heading', { name: 'Appearance' })).toBeVisible();
      await check();
      await page.keyboard.press('Control+3');
      await page.getByRole('button', { name: 'Jobs' }).click();
      await check();
      await page.getByRole('menuitem', { name: 'View' }).click();
      // An open menu floats above the window, outside its landmarks, as in every menu bar.
      await check('region');
      await page.keyboard.press('Escape');
      await page.keyboard.press('Control+k');
      await fadedIn(page.getByRole('dialog'));
      // The list scrolls with the arrow keys while the focus stays in the field above it.
      await check('scrollable-region-focusable');
    });
  }
});

test.describe('on macOS', () => {
  test('uses the system menu bar and has no menu bar of its own', async ({ page }) => {
    await pretendNative(page, mac);
    await openApp(page);
    await expect(page.getByRole('heading', { name: 'Welcome to PhReader' })).toBeVisible();
    await expect(page.getByRole('menubar')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Minimize' })).toHaveCount(0);
    await expect
      .poll(async () => (await nativeCalls(page)).map((call) => call.command))
      .toContain('plugin:menu|set_as_app_menu');
    const menu = (await nativeCalls(page)).find((call) => call.command === 'plugin:menu|new');
    expect(menu?.args.options.items.map((/** @type {any} */ item) => item.text)).toEqual([
      'PhReader',
      ...['File', 'Edit', 'View', 'Comment', 'Pages', 'Forms', 'Protect', 'Tools'],
      ...['Window', 'Help'],
    ]);
  });
});

test('starts with the saved settings and says that the old ones were damaged', async ({ page }) => {
  await pretendNative(page, windows, {
    settings: {
      spacing: 'comfortable',
      pageArea: 'theme',
      firstZoom: 'auto',
      firstLayout: 'continuous',
      continueReading: true,
      showLinks: false,
      askLinks: true,
      keepUnsaved: true,
      checkUpdates: false,
      betaUpdates: false,
      skippedUpdate: null,
      commentName: '',
      print: {
        printer: null,
        copies: 1,
        sides: 'printer',
        paper: 'printer',
        direction: 'auto',
        size: 'fit',
        content: 'comments',
        perSheet: 1,
        isGray: false,
      },
      theme: 'dark',
      reduceMotion: false,
      rememberFiles: true,
      showPreviews: true,
      recentAsList: false,
    },
    notice: 'DATABASE_REPLACED',
  });
  await openApp(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const message = page.getByText('Your settings were damaged and are back to the defaults');
  await expect(message).toBeVisible();
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations).toEqual([]);
  await page
    .getByRole('main')
    .locator('../..')
    .getByRole('button', { name: 'Close', exact: true })
    .last()
    .click();
  await expect(message).toBeHidden();
});

test('a problem in the interface goes to the log', async ({ page }) => {
  await pretendNative(page, windows);
  await openApp(page);
  await expect(page.getByRole('heading', { name: 'Welcome to PhReader' })).toBeVisible();
  await page.evaluate(() => void setTimeout(() => Promise.reject(new Error('boom'))));
  await expect
    .poll(
      async () =>
        (await nativeCalls(page)).find((call) => call.command === 'log_problem')?.args.message,
    )
    .toContain('window: Error: boom');
});

test('says so when the native side is missing', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('PhReader is not working correctly');
});
