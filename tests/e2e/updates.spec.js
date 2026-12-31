/**
 * @file Updates of the app (S21): asking for them, what is new, the download, and what goes wrong.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { numberedPdf } from '../pdf-builder.js';
import { fadedIn } from './fade.js';
import { nativeCalls, openApp, openFiles, pretendNative } from './native-mock.js';

/** @typedef {import('@playwright/test').Page} Page */

const SIZE = 38_000_000;
const NEWS = {
  version: '0.4.0',
  size: SIZE,
  publishedAt: '2026-12-20T09:00:00Z',
  changes: { new: ['Rotate several pages at once'], fixed: ['Large scans open faster'] },
};
const NOW = new Date().toISOString();

/**
 * Opens the app. Checks find the news, and a test ends the download with `finish`.
 *
 * @param {Page} page The page.
 * @param {object} [given] What differs.
 * @param {object | null} [given.news] What a check finds.
 * @param {object} [given.settings] Settings.
 * @param {object} [given.known] The answer of `load_updates`.
 * @param {'windows' | 'macos'} [given.os] The system.
 */
async function start(page, { news = NEWS, settings = {}, known = {}, os = 'windows' } = {}) {
  await pretendNative(page, { os, arch: 'x86_64' });
  await page.addInitScript(([news, settings, known, now]) => {
    const { nativeCommands, __TAURI_INTERNALS__: internals } = /** @type {any} */ (window);
    const invoke = internals.invoke;
    internals.invoke = async (/** @type {string} */ command, /** @type {any[]} */ ...rest) => {
      const answer = await invoke(command, ...rest);
      if (command === 'load_settings') Object.assign(answer.settings, settings);
      return answer;
    };
    const channels = /** @type {number[]} */ ([]);
    Object.assign(window, {
      // Bytes that arrive, as messages of the channel.
      receive: (/** @type {number} */ bytes) => {
        const channel = /** @type {any} */ (window).channel;
        channel.onmessage(bytes);
      },
      channels,
    });
    Object.assign(nativeCommands, {
      load_updates: () => ({ checkedAt: null, found: null, history: [], ...known }),
      check_update: () => ({ wasAsked: true, checkedAt: now, news }),
      download_update: (/** @type {any} */ { onProgress }) =>
        new Promise((resolve, reject) =>
          Object.assign(window, { channel: onProgress, finish: resolve, break: reject }),
        ),
      stop_update: () => /** @type {any} */ (window).finish(false),
    });
  }, /** @type {const} */ ([news, settings, known, NOW]));
  await openApp(page);
}

const checks = async (/** @type {Page} */ page) =>
  (await nativeCalls(page)).filter(({ command }) => command === 'check_update');
const receive = (/** @type {Page} */ page, /** @type {number} */ bytes) =>
  page.evaluate((bytes) => /** @type {any} */ (window).receive(bytes), bytes);
const finish = (/** @type {Page} */ page) =>
  page.evaluate(() => /** @type {any} */ (window).finish(true));
const refuse = (/** @type {Page} */ page, /** @type {string} */ code) =>
  page.evaluate((code) => /** @type {any} */ (window).break({ code, message: 'no' }), code);

async function askInHelp(/** @type {Page} */ page, name = 'Check for updates…') {
  await page.getByRole('menuitem', { name: 'Help', exact: true }).click();
  await page.getByRole('menuitem', { name }).click();
}

async function expectAccessible(/** @type {Page} */ page) {
  await fadedIn(page.getByRole('dialog'));
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
}

test('nothing is asked until the person agrees or asks', async ({ page }) => {
  await start(page, { news: null });
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Updates', exact: true }).click();
  await expect(page.getByText('Automatic checks are off')).toBeVisible();
  await expect(page.getByText('Not checked yet.')).toBeVisible();
  expect(await checks(page)).toEqual([]);

  await page.getByRole('button', { name: 'Check now' }).click();
  const dialog = page.getByRole('dialog', { name: 'Check for updates' });
  await expect(dialog.getByText('PhReader is up to date')).toBeVisible();
  await expectAccessible(page);
  expect((await checks(page)).map(({ args }) => args)).toEqual([{ isAutomatic: false }]);

  // Agreeing here begins at once.
  await dialog.getByText('Check automatically, at most once a day').click();
  await expect.poll(async () => (await checks(page)).at(-1)?.args).toEqual({ isAutomatic: true });
  await dialog.getByRole('button', { name: 'Close' }).last().click();
  await expect(page.getByText('PhReader checks once a day')).toBeVisible();
  await expect(page.getByText(/^You have 0\.1\.0\. Last check: Today/)).toBeVisible();
});

test('a daily check tells about a new version and leaves a mark', async ({ page }) => {
  await start(page, { settings: { checkUpdates: true } });
  await expect(page.getByRole('button', { name: 'Settings, Update to 0.4.0' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const notice = page.getByRole('status').filter({ hasText: 'PhReader 0.4.0 is available' });
  await expect(notice).toContainText('You have 0.1.0.');
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
  await notice.getByRole('button', { name: 'See what is new' }).click();
  await expect(page.getByText('Large scans open faster')).toBeVisible();
  await page.keyboard.press('Escape');
  await notice.getByRole('button', { name: 'Close' }).click();
  await expect(notice).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Settings, Update to 0.4.0' })).toBeVisible();

  await askInHelp(page, 'Update to 0.4.0…');
  const dialog = page.getByRole('dialog', { name: 'Update available' });
  await expect(dialog.getByText('Large scans open faster')).toBeVisible();
  await dialog.getByRole('button', { name: 'Skip this version' }).click();
  await expect(page.getByRole('button', { name: 'Settings', exact: true })).toBeVisible();
  const saved = (await nativeCalls(page)).findLast(({ command }) => command === 'save_settings');
  expect(saved?.args.settings.skippedUpdate).toBe('0.4.0');
});

test('a daily check without an answer says nothing', async ({ page }) => {
  await start(page, { settings: { checkUpdates: true } });
  await page.evaluate(() => {
    /** @type {any} */ (window).nativeCommands.check_update = () => {
      throw { code: 'UPDATE_UNREACHABLE', message: 'offline' };
    };
  });
  await page.getByRole('button', { name: /^Settings/ }).click();
  await page.getByRole('button', { name: 'Updates' }).click();
  const toggle = page.getByRole('switch', { name: 'Check automatically' });
  await toggle.click({ force: true });
  await toggle.click({ force: true });
  await expect.poll(async () => (await checks(page)).length).toBe(2);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('alert').filter({ hasText: /\S/ })).toHaveCount(0);
});

test('an update is downloaded while reading and installed after a question', async ({ page }) => {
  await start(page);
  await openFiles(page, { name: 'a.pdf', bytes: numberedPdf(2) });
  await askInHelp(page);
  const available = page.getByRole('dialog', { name: 'Update available' });
  await expect(available).toContainText('You have 0.1.0 · 38 MB · released 20 December 2026');
  await expectAccessible(page);
  await available.getByRole('button', { name: 'Download and install' }).click();

  const downloading = page.getByRole('dialog', { name: 'Downloading PhReader 0.4.0' });
  await receive(page, SIZE / 2);
  await expect(downloading.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50');
  await expect(downloading.getByText('19 MB of 38 MB')).toBeVisible();
  await expect(downloading.locator('[aria-current=step]')).toHaveText('1Download');
  await expectAccessible(page);
  await downloading.getByRole('button', { name: 'Hide' }).click();
  await receive(page, SIZE);
  await askInHelp(page, 'Downloading 0.4.0…');
  await expect(downloading.locator('[aria-current=step]')).toHaveText('2Check signature');
  await downloading.getByRole('button', { name: 'Hide' }).click();
  await finish(page);

  await askInHelp(page, 'Install 0.4.0…');
  const ready = page.getByRole('dialog', { name: 'PhReader 0.4.0 is ready' });
  await expectAccessible(page);
  await page.evaluate(() => {
    /** @type {any} */ (window).nativeCommands.install_update = () => {
      throw { code: 'OTHER_COPY_RUNNING', message: 'two' };
    };
  });
  await ready.getByRole('button', { name: 'Restart and install' }).click();
  await expect(ready.getByRole('alert')).toContainText('Another PhReader window is open');
  await page.evaluate(() => {
    /** @type {any} */ (window).nativeCommands.install_update = () => new Promise(() => {});
  });
  await ready.getByRole('button', { name: 'Restart and install' }).click();
  await expect(page.getByRole('dialog', { name: 'Installing PhReader 0.4.0' })).toBeVisible();
});

test('unsaved changes are asked about before the restart', async ({ page }) => {
  await start(page);
  await openFiles(page, { name: 'a.pdf', bytes: numberedPdf(3) });
  await page.getByRole('button', { name: 'Organize', exact: true }).first().click();
  await page.getByRole('button', { name: 'Rotate' }).first().click();
  await expect(page.getByText('Not saved').first()).toBeAttached();
  await askInHelp(page);
  await page.getByRole('button', { name: 'Download and install' }).click();
  await finish(page);
  await page.getByRole('button', { name: 'Restart and install' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const installs = async () =>
    (await nativeCalls(page)).filter(({ command }) => command === 'install_update').length;
  expect(await installs()).toBe(0);
  await askInHelp(page, 'Install 0.4.0…');
  await page.getByRole('button', { name: 'Restart and install' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^(Discard|Don)/ })
    .click();
  await expect.poll(installs).toBe(1);
});

test('a download can be cancelled', async ({ page }) => {
  await start(page);
  await askInHelp(page);
  await page.getByRole('button', { name: 'Download and install' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('dialog', { name: 'Update available' })).toBeVisible();
  const { command } = (await nativeCalls(page)).at(-1) ?? {};
  expect(command).toBe('stop_update');
});

test('a file with a wrong signature is not installed', async ({ page }) => {
  await start(page);
  await askInHelp(page);
  await page.getByRole('button', { name: 'Download and install' }).click();
  await refuse(page, 'UPDATE_NOT_VERIFIED');
  const dialog = page.getByRole('dialog', { name: 'The update was not installed' });
  await expect(dialog.getByRole('alert')).toContainText('Nothing was installed');
  await expect(dialog).toContainText('Version 0.1.0 still works');
  await expect(dialog.locator('[aria-current=step]')).toContainText('Check signature, failed');
  await expectAccessible(page);
  await dialog.getByRole('button', { name: 'Download again' }).click();
  await expect(page.getByRole('dialog', { name: 'Downloading PhReader 0.4.0' })).toBeVisible();
});

test('without the internet it says so and can be tried again', async ({ page }) => {
  await start(page);
  await page.evaluate(() => {
    const { nativeCommands } = /** @type {any} */ (window);
    const check = nativeCommands.check_update;
    nativeCommands.check_update = () => {
      nativeCommands.check_update = check;
      throw { code: 'UPDATE_UNREACHABLE', message: 'offline' };
    };
  });
  await askInHelp(page);
  const dialog = page.getByRole('dialog', { name: 'Could not check for updates' });
  await expect(dialog.getByRole('alert')).toContainText('no answer from github.com');
  await dialog.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('dialog', { name: 'Update available' })).toBeVisible();
});

test('on a Mac it says what Apple did not check, and when the app must be moved', async ({
  page,
}) => {
  await start(page, { os: 'macos', known: { found: '0.4.0' } });
  await page.getByRole('button', { name: 'Settings, Update to 0.4.0' }).click();
  await page.getByRole('button', { name: 'See what is new' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('not notarized by Apple');
  await dialog.getByRole('button', { name: 'Download and install' }).click();
  await refuse(page, 'APP_NOT_INSTALLED');
  await expect(dialog.getByRole('alert')).toContainText('move it to the Applications folder');
  await expect(dialog.getByRole('button', { name: 'Download again' })).toHaveCount(0);
});

test('Settings has the news, the versions that ran here and their pages', async ({ page }) => {
  const history = [
    { version: '0.1.0', since: '2026-12-20T10:00:00Z' },
    { version: '0.0.9', since: '2026-11-02T10:00:00Z' },
  ];
  await start(page, { settings: { checkUpdates: true }, known: { history } });
  await page.setViewportSize({ width: 960, height: 600 });
  await page.getByRole('button', { name: 'Settings, Update to 0.4.0' }).click();
  await page.getByRole('button', { name: 'Updates', exact: true }).click();
  await expect(page.getByText('PhReader 0.4.0 is available')).toBeVisible();
  await expect(page.getByText('Rotate several pages at once')).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
  await page.getByRole('button', { name: 'What changed in version 0.0.9' }).click();
  await expect(page.getByRole('dialog')).toContainText('/releases/tag/v0.0.9');
});
