/**
 * @file Makes pictures for the tests that add one.
 */

/** @typedef {import('@playwright/test').Page} Page */

/**
 * Sets the picture that the file dialog gives next.
 *
 * @param {Page} page The page.
 * @param {'png' | 'jpeg' | 'text'} kind What the file is.
 */
export async function choosePicture(page, kind) {
  await page.evaluate(async (kind) => {
    const canvas = document.createElement('canvas');
    Object.assign(canvas, { width: 80, height: 40 });
    const context = canvas.getContext('2d');
    if (context) {
      context.fillStyle = '#1557b0';
      context.fillRect(0, 0, kind === 'png' ? 40 : 80, 40);
    }
    /** @type {Blob} */
    const blob =
      kind === 'text'
        ? new Blob(['no picture'])
        : await new Promise((resolve) => {
            canvas.toBlob((made) => resolve(made ?? new Blob()), `image/${kind}`);
          });
    const bytes = await blob.arrayBuffer();
    /** @type {any} */ (window).nativeCommands.pick_picture = () => bytes;
  }, kind);
}
