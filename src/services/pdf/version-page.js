/**
 * @file Draws one page of a version of a document for the comparison.
 */

/**
 * Draws a page with its comments and fields.
 *
 * @param {import('./engine.js').Pdf} pdf The version.
 * @param {number} number The page, from 1.
 * @param {number} width How wide it is shown, in pixels of the window.
 * @param {readonly import('../native/marks.js').Mark['rect'][]} rects Places on the page.
 * @param {AbortSignal} signal Stops it when it is not needed any more.
 * @returns {Promise<{ canvas: HTMLCanvasElement, boxes: { left: string, top: string, width: string,
 *   height: string }[] }>} The picture, and where the places are on it.
 */
export async function drawPage(pdf, number, width, rects, signal) {
  const page = await pdf.getPage(number);
  signal.throwIfAborted();
  const whole = page.getViewport({ scale: 1 });
  const sharp = Math.max(1, window.devicePixelRatio);
  const viewport = page.getViewport({ scale: (width / whole.width) * sharp });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  Object.assign(canvas.style, { display: 'block', width: '100%' });
  const task = page.render({ canvas, viewport });
  const stop = () => task.cancel();
  signal.addEventListener('abort', stop, { once: true });
  try {
    await task.promise;
  } finally {
    signal.removeEventListener('abort', stop);
  }
  const boxes = rects.map((rect) => {
    const [x1 = 0, y1 = 0] = viewport.convertToViewportPoint(rect[0], rect[1]);
    const [x2 = 0, y2 = 0] = viewport.convertToViewportPoint(rect[2], rect[3]);
    const part = (/** @type {number} */ a, /** @type {number} */ all) => `${(a / all) * 100}%`;
    return {
      left: part(Math.min(x1, x2), viewport.width),
      top: part(Math.min(y1, y2), viewport.height),
      width: part(Math.abs(x2 - x1), viewport.width),
      height: part(Math.abs(y2 - y1), viewport.height),
    };
  });
  return { canvas, boxes };
}
