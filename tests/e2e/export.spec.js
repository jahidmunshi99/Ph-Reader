/**
 * @file Exporting and converting. The native side is a stand-in here; writing the files, the new
 * documents and LibreOffice are tested in `src-tauri/tests/conversion.rs`.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { makePdf } from '../pdf-builder.js';
import { fadedIn } from './fade.js';
import { nativeCalls, openApp, openFiles, pretendNative } from './native-mock.js';

/** @typedef {import('@playwright/test').Page} Page */

/** A comment on the first page, a small second page, and nothing on the third. */
const report = {
  name: 'Report.pdf',
  bytes: makePdf({
    pages: [
      { lines: ['First line', 'Second line'], hasComment: true },
      { lines: ['Small page'], size: [144, 72] },
      {},
    ],
  }),
};
const scan = { name: 'Scan.pdf', bytes: readFileSync('tests/fixtures/scan.pdf') };

const dialog = (/** @type {Page} */ page, /** @type {string | RegExp} */ name) =>
  page.getByRole('dialog', { name });
const press = (/** @type {Page} */ page, /** @type {string | RegExp} */ name) =>
  page.getByRole('dialog').getByRole('button', { name }).click();
// The words belong to the box or circle beside them.
const choose = (/** @type {Page} */ page, /** @type {string} */ words) =>
  page.getByRole('dialog').locator('label').getByText(words, { exact: true }).click();

const pickOne = (/** @type {Page} */ page, /** @type {string} */ name) =>
  page.getByRole('dialog').getByRole('radio', { name }).click();

/**
 * Closes the open dialog with the keyboard. While one is open, no command runs behind it.
 *
 * @param {Page} page The page.
 */
async function leave(page) {
  const open = page.getByRole('dialog');
  await fadedIn(open);
  await page.keyboard.press('Escape');
  await expect(open).toBeHidden();
}

/**
 * Gives the arguments of all calls of a native command.
 *
 * @param {Page} page The page.
 * @param {string} command Its name.
 * @returns {Promise<any[]>} The arguments.
 */
async function argsOf(page, command) {
  return (await nativeCalls(page)).filter((call) => call.command === command).map((it) => it.args);
}

/**
 * Opens a document and one of the dialogs from the menu.
 *
 * @param {Page} page The page.
 * @param {string} menu The menu.
 * @param {string} name The command.
 * @param {import('./native-mock.js').TestFile | null} [file] The document, or null for none.
 */
async function openDialog(page, menu, name, file = report) {
  if (file) {
    await openFiles(page, file);
    await expect(page.getByRole('region', { name: `Pages of ${file.name}` })).toBeVisible();
  }
  await page.getByRole('menuitem', { name: menu, exact: true }).click();
  await page.getByRole('menuitem', { name }).click();
  await fadedIn(page.getByRole('dialog'));
}

/**
 * Lets a native command wait, or fail.
 *
 * @param {Page} page The page.
 * @param {string} command Its name.
 * @param {string | null} code Code of the error; null lets it wait until `window.goOn()`.
 */
async function change(page, command, code) {
  await page.evaluate(([command, code]) => {
    const app = /** @type {any} */ (window);
    const answer = app.nativeCommands[command ?? ''];
    const wait = new Promise((resolve) => (app.goOn = resolve));
    app.nativeCommands[command ?? ''] = async (/** @type {any[]} */ ...given) => {
      if (code) throw { code, message: 'test' };
      await wait;
      return answer(...given);
    };
  }, /** @type {const} */ ([command, code]));
}

const goOn = (/** @type {Page} */ page) =>
  page.evaluate(() => /** @type {any} */ (window).goOn(null));

/**
 * Reads the pictures that were saved.
 *
 * @param {Page} page The page.
 * @returns {Promise<{ name: string, type: string, width: number, height: number, red: number, colored: number }[]>}
 *   Their names and sizes, and how many of their pixels are red and have a colour at all.
 */
function savedPictures(page) {
  return page.evaluate(async () => {
    const found = [];
    for (const { name, content } of /** @type {any} */ (window).nativePictures) {
      const image = await createImageBitmap(new Blob([content]));
      const { width, height } = image;
      const canvas = document.createElement('canvas');
      Object.assign(canvas, { width, height });
      const context = canvas.getContext('2d');
      if (!context) throw new Error('no context');
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, 0, width, height);
      let [red, colored] = [0, 0];
      for (let at = 0; at < data.length; at += 4) {
        const [r = 0, g = 0, b = 0] = data.subarray(at, at + 3);
        if (r > 200 && g < 60 && b < 60) red += 1;
        if (Math.max(r, g, b) - Math.min(r, g, b) > 8) colored += 1;
      }
      const type = content[0] === 0x89 ? 'png' : 'jpeg';
      found.push({ name, type, width, height, red, colored });
    }
    return found;
  });
}

/**
 * Sets what the file dialog for a new document gives. New documents show the report.
 *
 * @param {Page} page The page.
 * @param {...{ name: string, content: string | [width: number, height: number] }} files The files:
 *   words, or the size of a picture.
 */
async function setMaterial(page, ...files) {
  await page.evaluate(
    async ([files, made]) => {
      const given = [];
      for (const { name, content } of files) {
        let blob = new Blob([String(content)]);
        if (typeof content !== 'string') {
          const canvas = document.createElement('canvas');
          Object.assign(canvas, { width: content[0], height: content[1] });
          canvas.getContext('2d')?.fillRect(0, 0, 10, 10);
          blob = await new Promise((resolve) => {
            canvas.toBlob((picture) => resolve(picture ?? new Blob()));
          });
        }
        given.push({ name, bytes: new Uint8Array(await blob.arrayBuffer()) });
      }
      /** @type {any} */ (window).setMaterial(given, new Uint8Array(made));
    },
    /** @type {const} */ ([files, [...report.bytes]]),
  );
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await pretendNative(page, { os: 'windows', arch: 'x86_64' });
  await openApp(page);
});

test('exports pages as images', async ({ page }) => {
  await openDialog(page, 'File', 'Export pages as images…');
  const own = dialog(page, 'Export pages as images');
  await expect(own.getByRole('img', { name: 'Preview of page 1' })).toBeVisible();
  await expect(own).toContainText('3 new files. The PDF is not changed.');
  await expect(own).toContainText('300 dpi · first page 2479 × 3508 px');
  await expect(own).toContainText('Report-001.png');
  await expect(own).toContainText('and 1 more');
  await expect(own).toContainText(/About .+ in total/);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await choose(page, 'Range');
  await own.getByRole('textbox', { name: 'Which pages' }).fill('9');
  await expect(own).toContainText('Type pages from 1 to 3');
  await expect(own.getByRole('button', { name: 'Export images' })).toBeDisabled();
  await own.getByRole('textbox', { name: 'Which pages' }).fill('1-2');
  await pickOne(page, 'Screen 150');
  await press(page, 'Export 2 images');

  const result = dialog(page, '2 images are saved');
  await expect(result).toContainText('In the folder Documents. Report.pdf itself did not change.');
  expect(await savedPictures(page)).toMatchObject([
    { name: 'Report-001', type: 'png', width: 1240, height: 1754 },
    { name: 'Report-002', type: 'png', width: 300, height: 150, red: 0 },
  ]);
  expect((await savedPictures(page))[0]?.red).toBeGreaterThan(100_000);
  await press(page, 'Show in folder');
  expect(await argsOf(page, 'show_file')).toEqual([{ file: 2 }]);
  await change(page, 'show_file', 'FILE_NOT_FOUND');
  await press(page, 'Show in folder');
  await expect(result.getByRole('alert')).toContainText('The folder could not be shown');
  await result.getByText('Close', { exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('leaves comments and colours out of images', async ({ page }) => {
  await openDialog(page, 'File', 'Export pages as images…');
  await choose(page, 'Current (1)');
  await pickOne(page, 'JPEG');
  await pickOne(page, 'Screen 150');
  await choose(page, 'Include comments and highlights');
  await press(page, 'Export 1 image');
  await expect(dialog(page, '1 image is saved')).toBeVisible();
  const [plain] = await savedPictures(page);
  expect(plain).toMatchObject({ name: 'Report-001', type: 'jpeg', red: 0 });
  await leave(page);

  await openDialog(page, 'File', 'Export pages as images…', null);
  await choose(page, 'Current (1)');
  await pickOne(page, 'Screen 150');
  await page.getByRole('button', { name: /Colour/ }).click();
  await page.getByRole('option', { name: 'Shades of grey' }).click();
  await press(page, 'Export 1 image');
  await expect(dialog(page, '1 image is saved')).toBeVisible();
  const gray = (await savedPictures(page))[1];
  expect(gray).toMatchObject({ type: 'png', red: 0, colored: 0 });
});

test('goes on in the background, and keeps finished images when it is stopped', async ({
  page,
}) => {
  await openDialog(page, 'File', 'Export pages as images…');
  await change(page, 'save_picture', null);
  await press(page, 'Export 3 images');
  await expect(dialog(page, 'Exporting images')).toContainText('Page 1 · 1 of 3');
  await fadedIn(page.getByRole('dialog'));
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await press(page, 'Continue in background');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('button', { name: 'Jobs (1)' }).click();
  const jobs = page.getByRole('complementary', { name: 'Jobs' });
  await expect(jobs.getByRole('progressbar', { name: 'Page 1 · 1 of 3' })).toBeVisible();
  await page.getByRole('menuitem', { name: 'File', exact: true }).click();
  await expect(page.getByRole('menuitem', { name: /^Extract images/ })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await page.keyboard.press('Escape');
  await goOn(page);
  const note = page.getByRole('status').filter({ hasText: '3 images are saved' });
  await expect(note).toBeVisible();
  await expect(jobs).toContainText(/Finished at/);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await note.getByRole('button', { name: 'Close' }).click();

  await openDialog(page, 'File', 'Export pages as images…', null);
  await change(page, 'save_picture', null);
  await press(page, 'Export 3 images');
  await press(page, 'Stop');
  await expect(dialog(page, 'Stopped')).toContainText('No file was made.');
  await leave(page);
  await expect(jobs).toContainText(/Stopped at/);
  await jobs.getByRole('button', { name: 'Clear' }).click();
  await expect(jobs).toContainText('No jobs');
});

test('says why an export did not finish, and stops with the document', async ({ page }) => {
  await openDialog(page, 'File', 'Export pages as images…');
  await change(page, 'save_picture', 'FILE_NOT_SAVED');
  await press(page, 'Export 3 images');
  const result = dialog(page, 'The export did not finish');
  await expect(result).toContainText('Check that the disk is not full');
  await expect(result).toContainText('No file was made.');
  await leave(page);

  await openDialog(page, 'File', 'Export pages as images…', null);
  await change(page, 'save_picture', null);
  await press(page, 'Export 3 images');
  await press(page, 'Continue in background');
  await page.keyboard.press('Control+w');
  await page.getByRole('button', { name: 'Jobs', exact: true }).click();
  await expect(page.getByRole('complementary', { name: 'Jobs' })).toContainText(/Stopped at/);
});

test('extracts the images that are inside a document', async ({ page }) => {
  await openDialog(page, 'File', 'Extract images…', scan);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await press(page, 'Extract images');
  await expect(dialog(page, /images? (is|are) saved/)).toBeVisible();
  const [first] = await savedPictures(page);
  expect(first).toMatchObject({ name: 'Scan-image-001', type: 'png' });
  expect(first?.width).toBeGreaterThan(500);
  await leave(page);

  await openDialog(page, 'File', 'Extract images…');
  await press(page, 'Extract images');
  await expect(dialog(page, 'No images were found')).toBeVisible();
});

test('exports the text', async ({ page }) => {
  await openDialog(page, 'File', 'Export text…');
  const own = dialog(page, 'Export text');
  // Nothing is added to the words unless the person wants it.
  await expect(own.locator('pre')).toHaveText('First line\nSecond line\n');
  await own.getByText('Mark where each page begins').click();
  await expect(own.locator('pre')).toHaveText('— Page 1 —\n\nFirst line\nSecond line\n');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await press(page, 'Save text…');
  await expect(dialog(page, 'The text is saved')).toContainText('1 page had no text.');
  await expect(
    page.getByRole('dialog').getByRole('button', { name: 'Close' }).last(),
  ).toBeFocused();
  expect(await argsOf(page, 'save_text')).toMatchObject([
    {
      name: 'Report.txt',
      text: '— Page 1 —\n\nFirst line\nSecond line\n\n— Page 2 —\n\nSmall page\n',
    },
  ]);
  await leave(page);

  await openDialog(page, 'File', 'Export text…', scan);
  await expect(own).toContainText('Page 1 has no text');
  await press(page, 'Save text…');
  await expect(own).toContainText('There is no text on these pages');
  expect(await argsOf(page, 'save_text')).toHaveLength(1);
});

test('makes a PDF from images', async ({ page }) => {
  await page.keyboard.press('Control+7');
  await expect(page.getByText('Or make a new PDF from other files:')).toBeVisible();
  await page.getByRole('button', { name: 'PDF from images…' }).click();
  const own = dialog(page, 'PDF from images');
  await expect(own.getByRole('button', { name: 'Make PDF' })).toBeDisabled();
  await setMaterial(
    page,
    { name: 'wide.png', content: [400, 200] },
    { name: 'broken.png', content: 'no picture' },
    { name: 'tall.png', content: [100, 300] },
  );
  await press(page, 'Add images…');
  await expect(own.getByRole('listitem')).toHaveCount(2);
  await expect(own.getByRole('alert')).toContainText('broken.png');
  await press(page, 'Move tall.png up');
  await expect(own.getByRole('listitem').first()).toContainText('tall.png');
  await choose(page, 'A4');
  await choose(page, '1 cm');
  await fadedIn(own);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await change(page, 'create_document', 'FILE_NOT_SAVED');
  await press(page, 'Make PDF');
  await expect(own.getByRole('alert').last()).toContainText('The new file was not made');
  await page.evaluate(() => {
    const { nativeCommands: commands } = /** @type {any} */ (window);
    commands.create_document = (/** @type {any} */ { name }) => commands.convert_office({ name });
  });
  await press(page, 'Make PDF');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^tall\.pdf/ })).toBeVisible();
  const last = (await argsOf(page, 'create_document')).at(-1);
  expect(last.pages[0].width).toBeLessThan(last.pages[0].height);
  expect(last.pages[1].width).toBeGreaterThan(last.pages[1].height);
  expect(last.objects).toMatchObject([
    { page: 1, kind: 'image' },
    { page: 2, kind: 'image' },
  ]);
  // Nothing of the pictures stays open.
  expect((await argsOf(page, 'close_document')).length).toBeGreaterThanOrEqual(3);
});

test('makes a PDF from a text file, but only with letters it can write', async ({ page }) => {
  await openDialog(page, 'Tools', 'PDF from a text file…', null);
  const own = dialog(page, 'PDF from a text file');
  await setMaterial(page, { name: 'bangla.txt', content: 'বাংলা' });
  await press(page, 'Choose a text file…');
  await expect(own.getByRole('alert')).toContainText('cannot be written here');
  await expect(own.getByRole('button', { name: 'Make PDF' })).toBeDisabled();

  const wide = 'm'.repeat(80);
  const lines = Array.from({ length: 98 }, (_, index) => `Line ${index + 1}`);
  const text = [...lines, 'Name    Sum', wide].join('\r\n');
  await setMaterial(page, { name: 'notes.txt', content: text });
  await press(page, 'Choose another file…');
  await expect(own).toContainText('2 pages');
  await expect(own.getByRole('img', { name: 'Preview of the first page' })).toBeVisible();
  // The words go in as they are, so there is nothing to choose about them.
  await expect(own.getByRole('radio')).toHaveCount(2);
  await expect(own.getByRole('textbox')).toHaveCount(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await press(page, 'Make PDF');
  await expect(page.getByRole('button', { name: /^notes\.pdf/ })).toBeVisible();
  const [made] = await argsOf(page, 'create_document');
  expect(made.pages).toHaveLength(2);
  expect(made.objects[0]).toMatchObject({ kind: 'textBox', font: 'mono', fontSize: 10 });
  expect(made.objects[0].lines[0]).toBe('Line 1');
  expect(made.objects[1].lines).toContain('Name    Sum');
  expect(made.objects[1].lines.at(-1)).toBe(wide);
});

test('needs LibreOffice for office files', async ({ page }) => {
  await page.evaluate(() => {
    /** @type {any} */ (window).nativeCommands.find_office = (/** @type {any} */ args) =>
      args.isChoosing;
  });
  await openDialog(page, 'Tools', 'PDF from an office file…', null);
  const own = dialog(page, 'PDF from an office file');
  await expect(own).toContainText('LibreOffice was not found');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await press(page, 'Get LibreOffice');
  expect(await argsOf(page, 'open_link')).toEqual([
    { url: 'https://www.libreoffice.org/download/' },
  ]);
  await press(page, 'Check again');
  await expect(own).toContainText('It is still not there');
  await press(page, 'Show where it is…');
  await expect(own).toContainText('Converted by LibreOffice on this computer');
  await expect(own.getByRole('button', { name: 'Make PDF' })).toBeDisabled();

  await setMaterial(page, { name: 'Letter.docx', content: 'words' });
  await press(page, 'Choose an office file…');
  await expect(own).toContainText('Letter.docx');
  await change(page, 'convert_office', null);
  await press(page, 'Make PDF');
  await expect(dialog(page, 'Converting to PDF')).toContainText('Letter.docx');
  await press(page, 'Continue in background');
  await goOn(page);
  const note = page.getByRole('status').filter({ hasText: 'The PDF is ready' });
  await expect(note).toContainText('Letter.pdf');
  await note.getByRole('button', { name: 'Open' }).click();
  const pages = page.getByRole('region', { name: 'Pages of Letter.pdf' });
  await expect(pages).toBeVisible();

  // Jobs finds the new file, also when its tab was closed.
  await page.keyboard.press('Control+w');
  await expect(pages).toBeHidden();
  await page.getByRole('button', { name: 'Jobs', exact: true }).click();
  const jobs = page.getByRole('complementary', { name: 'Jobs' });
  await jobs.getByRole('button', { name: 'Show in folder' }).click();
  expect(await argsOf(page, 'show_file')).toHaveLength(1);
  await jobs.getByRole('button', { name: 'Open' }).click();
  await expect(pages).toBeVisible();
});

test('comes back to the office file when no place was chosen, and says why it failed', async ({
  page,
}) => {
  await openDialog(page, 'Tools', 'PDF from an office file…', null);
  await setMaterial(page, { name: 'Letter.docx', content: 'words' });
  await press(page, 'Choose an office file…');
  await page.evaluate(() => {
    /** @type {any} */ (window).nativeCommands.convert_office = () => ({
      documents: [],
      failures: [],
      file: null,
    });
  });
  const own = dialog(page, 'PDF from an office file');
  await press(page, 'Make PDF');
  await expect.poll(async () => (await argsOf(page, 'convert_office')).length).toBe(1);
  await expect(own).toContainText('Letter.docx');
  await change(page, 'convert_office', 'OFFICE_FAILED');
  await press(page, 'Make PDF');
  await expect(dialog(page, 'The file was not converted')).toContainText(
    'LibreOffice could not convert the file.',
  );
});

test('makes a smaller copy, or says that it would not be smaller', async ({ page }) => {
  await openDialog(page, 'Tools', 'Make file smaller…');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await press(page, 'Make smaller');
  await expect(dialog(page, 'The new file is 50 % smaller')).toContainText(
    '2.1 MB instead of 4.2 MB. Report.pdf itself did not change.',
  );
  await expect(
    page.getByRole('dialog').getByRole('button', { name: 'Close' }).last(),
  ).toBeFocused();
  await leave(page);
  await expect(page.getByRole('button', { name: /^Report \(smaller\)\.pdf/ })).toBeVisible();

  await page.evaluate(() => {
    /** @type {any} */ (window).nativeCommands.shrink_document = () => ({
      opened: { documents: [], failures: [] },
      before: 100,
      after: 120,
    });
  });
  await openDialog(page, 'Tools', 'Make file smaller…', null);
  await press(page, 'Make smaller');
  await expect(dialog(page, 'This file is already small')).toBeVisible();
});

test('offers everything in the Process workspace, also in a small window', async ({ page }) => {
  await openFiles(page, report);
  await page.keyboard.press('Control+7');
  const toolbar = page.getByRole('toolbar', { name: 'Process tools' });
  await toolbar.getByRole('button', { name: 'Convert' }).click();
  await expect(page.getByRole('menuitem')).toHaveCount(4 + 10);
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 960, height: 600 });
  await toolbar.getByRole('button', { name: 'Export' }).click();
  await page.getByRole('menuitem', { name: 'Export pages as images…' }).click();
  const own = dialog(page, 'Export pages as images');
  await expect(own.getByRole('button', { name: 'Export 3 images' })).toBeInViewport();
  await expect(own.getByRole('img')).toBeHidden();
});
