/**
 * @file Gives every page that is drawn a layer for marks, and takes marks of the file away that were
 * changed or removed since it was opened.
 */
import { logProblem } from '../native/log.js';
import { baseOf, pageAt, positionOf } from './arranged.js';

/**
 * @typedef {import('./engine.js').Pdf} Pdf
 * @typedef {import('../native/marks.js').Mark} Mark
 *
 * @typedef {object} MarkLayer
 * @property {number} page The lasting number of the page, which its marks have too.
 * @property {number} position Where the page is now, from 1.
 * @property {HTMLElement} element Lies over the whole page.
 * @property {HTMLElement} objects The same, for new objects, which are below all marks.
 * @property {HTMLElement} markers The same, for markers: it is mixed with the colours below, which
 *   something above other layers cannot be.
 * @property {number} width Width of the page at 100 %, as it is shown.
 * @property {number} height Height of the page at 100 %, as it is shown.
 * @property {number[]} matrix From the units of the page to these, as in SVG.
 * @property {number} turns Quarter turns to the right that the page itself asks for.
 * @property {number} viewTurns Quarter turns that the person added.
 * @property {Mark['rect']} box The space of the page in its own units.
 */

/**
 * Names and pages of the marks that are hidden in each document, as it was opened. It lasts longer
 * than a viewer.
 *
 * @type {WeakMap<Pdf, Map<string, number>>}
 */
const hiddenMarks = new WeakMap();

/** What PDF.js says of a page that it has not begun to draw (`RenderingStates.INITIAL`). */
const NOT_STARTED = 0;

/** Free space beside a part of a wide page that is gone to, in pixels of the screen. */
const SPACE_LEFT = 24;

/**
 * Keeps the layers in step with the pages.
 *
 * @param {object} options
 * @param {HTMLElement} options.container The scrolling element.
 * @param {{ on: (name: string, listener: (event: any) => void) => void }} options.eventBus Tells when
 *   a page was drawn.
 * @param {import('pdfjs-dist/legacy/web/pdf_viewer.mjs').PDFViewer} options.viewer The page viewer.
 * @param {Pdf} options.pdf The document.
 * @param {(layers: MarkLayer[]) => void} options.onLayers Called when other pages are drawn.
 * @returns Actions of the layers.
 */
export function createMarkLayers({ container, eventBus, viewer, pdf, onLayers }) {
  /** By position. @type {Map<number, MarkLayer>} */
  const layers = new Map();
  const report = () => onLayers([...layers.values()]);

  // A page that is far away loses its picture; its layer goes then too.
  const watcher = new MutationObserver((changes) => {
    let isDifferent = false;
    for (const page of new Set(changes.map(({ target }) => target))) {
      if (!(page instanceof HTMLElement) || page.querySelector('canvas')) continue;
      const number = Number(page.dataset.pageNumber);
      const layer = layers.get(number);
      if (!layer) continue;
      page.removeChild(layer.objects);
      page.removeChild(layer.markers);
      page.removeChild(layer.element);
      isDifferent = layers.delete(number) || isDifferent;
    }
    if (isDifferent) report();
  });

  eventBus.on('pagerendered', (/** @type {{ pageNumber: number }} */ { pageNumber: position }) => {
    const { div, viewport, pdfPage } = viewer.getPageView(position - 1);
    const known = layers.get(position);
    const element = known?.element ?? makeLayer('mark-layer');
    const objects = known?.objects ?? makeLayer('mark-layer objects');
    const markers = known?.markers ?? makeLayer('mark-layer markers');
    if (!known) div.append(objects, markers, element);
    if (!known) watcher.observe(div, { childList: true });
    const { width, height, transform, rotation } = viewport.clone({ scale: 1 });
    const turns = pdfPage.rotate / 90;
    const viewTurns = (rotation / 90 - turns + 4) % 4;
    if (known?.viewTurns === viewTurns) return;
    const box = pdfPage.view;
    const size = { width, height, matrix: transform };
    const { page } = pageAt(pdf, position);
    const elements = { element, objects, markers };
    layers.set(position, { page, position, ...elements, ...size, turns, viewTurns, box });
    report();
  });

  // Words that PDF.js shows about a mark are old when the mark changed.
  const styles = new CSSStyleSheet();
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, styles];
  let last = Promise.resolve();
  let isOver = false;
  const onProblem = (/** @type {unknown} */ error) => logProblem('mark layers', error);

  /**
   * Hides marks of the file and shows the others.
   *
   * @param {Mark[]} replaced Marks that must not be drawn.
   * @param {Mark[]} touched Marks whose comments are not those of the file any more.
   */
  function replace(replaced, touched) {
    // One after the other, because each looks at what the one before did.
    last = last.then(() => update(replaced, touched)).catch(onProblem);
  }

  /**
   * Does the work of `replace`.
   *
   * @param {Mark[]} replaced As there.
   * @param {Mark[]} touched As there.
   */
  async function update(replaced, touched) {
    const names = await Promise.all(touched.map((mark) => nameOf(pdf, mark)));
    if (isOver) return;
    const selectors = names
      .filter((name) => name !== null)
      .flatMap((name) => [
        `[data-annotation-id="${name}"]`,
        `[data-annotation-id="popup_${name}"]`,
      ]);
    styles.replaceSync(selectors.length > 0 ? `${selectors.join()} { display: none; }` : '');

    const before = hiddenMarks.get(baseOf(pdf)) ?? new Map();
    /** @type {Map<string, number>} */
    const after = new Map();
    for (const mark of replaced) {
      // Every one that is replaced is also touched.
      const name = names[touched.indexOf(mark)];
      if (name) after.set(name, mark.page);
    }
    hiddenMarks.set(baseOf(pdf), after);
    /** @type {Set<number>} */
    const pages = new Set();
    for (const [name, page] of after) {
      if (before.has(name)) continue;
      pdf.annotationStorage.setValue(name, { noView: true, noPrint: true });
      pages.add(page);
    }
    for (const [name, page] of before) {
      if (after.has(name)) continue;
      pdf.annotationStorage.remove(name);
      pages.add(page);
    }
    redraw(pages);
  }

  /**
   * Draws pages again, because something on them is different.
   *
   * @param {Set<number>} pages Their lasting numbers.
   */
  function redraw(pages) {
    // Also a page that is being drawn at this moment. The others learn it when their time comes.
    for (const page of pages) {
      const position = positionOf(pdf, page);
      const view = position && viewer.getPageView(position - 1);
      if (view && view.renderingState !== NOT_STARTED) view.update({});
    }
    if (pages.size > 0) viewer.update();
  }

  /**
   * Tells if a part of a page is in the visible area.
   *
   * @param {number} page The lasting number of the page.
   * @param {Mark['rect']} rect The part.
   * @returns {boolean} True when all of its height and its left edge can be seen.
   */
  function isVisible(page, rect) {
    const layer = layers.get(positionOf(pdf, page) ?? 0);
    if (!layer?.element.isConnected) return false;
    const area = container.getBoundingClientRect();
    const place = toScreen(layer, rect);
    return (
      place.top >= area.top &&
      place.bottom <= area.bottom &&
      place.left >= area.left &&
      place.left < area.right
    );
  }

  /**
   * Goes to a part of a page and leaves some space above it.
   *
   * @param {number} page The lasting number of the page.
   * @param {Mark['rect']} rect The part.
   */
  function scrollTo(page, rect) {
    const position = positionOf(pdf, page);
    if (!position) return;
    viewer.scrollPageIntoView({
      pageNumber: position,
      destArray: [null, { name: 'XYZ' }, rect[0], rect[3], null],
      allowNegativeOffset: true,
    });
    // PDF.js puts the point at the left edge, also when the page is wider than the area.
    const { div, viewport } = viewer.getPageView(position - 1);
    const [from] = viewport.convertToViewportPoint(rect[0], rect[1]);
    const [to] = viewport.convertToViewportPoint(rect[2], rect[3]);
    const start = div.getBoundingClientRect().left + Math.min(from, to);
    const left = Math.min(0, start - container.getBoundingClientRect().left - SPACE_LEFT);
    container.scrollBy({ left, top: -container.clientHeight / 4, behavior: 'instant' });
  }

  const destroy = () => {
    isOver = true;
    watcher.disconnect();
    layers.clear();
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== styles);
  };

  return { replace, redraw, isVisible, scrollTo, destroy };
}

/**
 * Makes an element that stays on its page. PDF.js empties a page before it draws it again, by calling
 * `remove` of everything in it. That would take the focus and the pointer from a mark that is being
 * moved.
 *
 * @param {string} className Its classes.
 * @returns {HTMLElement} The element.
 */
function makeLayer(className) {
  const element = document.createElement('div');
  element.className = className;
  element.remove = () => {};
  return element;
}

/**
 * Finds the name that PDF.js has for a mark. One that has no object of its own in the file is found
 * by its place.
 *
 * @param {Pdf} pdf The document.
 * @param {Mark} mark The mark.
 * @returns {Promise<string | null>} The name.
 */
async function nameOf(pdf, { object, page, rect }) {
  if (object) return object;
  const annotations = await (await baseOf(pdf).getPage(page)).getAnnotations();
  const found = annotations.find((/** @type {{ rect: number[] }} */ annotation) =>
    annotation.rect.every((value, index) => Math.abs(value - (rect[index] ?? 0)) < 0.01),
  );
  return found?.id ?? null;
}

/**
 * Finds the point of a page that is at a point of the window.
 *
 * @param {MarkLayer} layer The layer of the page.
 * @param {number} x From the left of the window.
 * @param {number} y From its top.
 * @returns {[number, number]} The point in the units of the page.
 */
export function toPage({ element, width, height, matrix }, x, y) {
  const box = element.getBoundingClientRect();
  const [a = 1, b = 0, c = 0, d = 1, e = 0, f = 0] = matrix;
  const px = ((x - box.left) / box.width) * width - e;
  const py = ((y - box.top) / box.height) * height - f;
  const size = a * d - b * c;
  return [(d * px - c * py) / size, (a * py - b * px) / size];
}

/**
 * Finds where a part of a page is on its layer.
 *
 * @param {MarkLayer} layer The layer of the page.
 * @param {Mark['rect']} rect The part, in the units of the page.
 * @returns {{ left: number, top: number, width: number, height: number }} The place, as parts of the
 *   layer from 0 to 1.
 */
export function toLayer({ width, height, matrix }, [left, bottom, right, top]) {
  const [a = 1, b = 0, c = 0, d = 1, e = 0, f = 0] = matrix;
  const xs = [a * left + c * bottom + e, a * right + c * top + e];
  const ys = [b * left + d * bottom + f, b * right + d * top + f];
  return {
    left: Math.min(...xs) / width,
    top: Math.min(...ys) / height,
    width: Math.abs((xs[1] ?? 0) - (xs[0] ?? 0)) / width,
    height: Math.abs((ys[1] ?? 0) - (ys[0] ?? 0)) / height,
  };
}

/**
 * Finds where a part of a page is in the window.
 *
 * @param {MarkLayer} layer The layer of the page.
 * @param {Mark['rect']} rect The part, in the units of the page.
 * @returns {DOMRect} The place.
 */
export function toScreen(layer, rect) {
  const box = layer.element.getBoundingClientRect();
  const { left, top, width, height } = toLayer(layer, rect);
  return new DOMRect(
    box.left + left * box.width,
    box.top + top * box.height,
    width * box.width,
    height * box.height,
  );
}
