/**
 * @file Looks at what was drawn on a page.
 */

/**
 * Tells how much of a drawn page is dark.
 *
 * @param {import('@playwright/test').Page} page The browser page.
 * @param {number} number The page of the document.
 * @returns {Promise<number>} Number of dark pixels; not a number while the page is drawn anew.
 */
export function inkOn(page, number) {
  return page
    .locator(`.page[data-page-number="${number}"] canvas`)
    .first()
    .evaluate((element) => {
      const canvas = /** @type {HTMLCanvasElement} */ (element);
      // PDF.js empties a canvas before it takes it away.
      if (canvas.width === 0 || canvas.height === 0) return NaN;
      const copy = document.createElement('canvas');
      copy.width = canvas.width;
      copy.height = canvas.height;
      const context = /** @type {CanvasRenderingContext2D} */ (copy.getContext('2d'));
      context.fillStyle = 'white';
      context.fillRect(0, 0, copy.width, copy.height);
      context.drawImage(canvas, 0, 0);
      const { data } = context.getImageData(0, 0, copy.width, copy.height);
      let dark = 0;
      for (let at = 0; at < data.length; at += 4) if ((data[at] ?? 255) < 128) dark++;
      return dark;
    });
}

/**
 * Tells how much of a picture is dark. Runs in the browser page.
 *
 * @param {Element} element The picture.
 * @returns {number} Number of dark pixels.
 */
export function inkOfImage(element) {
  const image = /** @type {HTMLImageElement} */ (element);
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
  context.drawImage(image, 0, 0);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  let dark = 0;
  for (let at = 0; at < data.length; at += 4) if ((data[at] ?? 255) < 128) dark++;
  return dark;
}
