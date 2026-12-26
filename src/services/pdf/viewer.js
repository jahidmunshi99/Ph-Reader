/**
 * @file The adapter around the page viewer of PDF.js, which draws only the pages near the visible
 * ones. The rest of the app knows it as a small set of actions and one report of what is shown.
 */
import { AnnotationEditorType, AnnotationMode } from 'pdfjs-dist/legacy/build/pdf.mjs';
import {
  EventBus,
  PDFLinkService,
  PDFViewer,
  ScrollMode,
  SpreadMode,
} from 'pdfjs-dist/legacy/web/pdf_viewer.mjs';
import { ASSETS } from './engine.js';
import { showUndrawnValues } from './forms.js';
import { createHighlights } from './highlights.js';
import { getLayerConfig } from './extras.js';
import { createMarkLayers } from './mark-layers.js';
import { LARGEST_SCALE, SMALLEST_SCALE } from './view.js';

/**
 * @typedef {import('./view.js').Layout} Layout
 * @typedef {import('./view.js').Zoom} Zoom
 * @typedef {import('./view.js').Place} Place
 * @typedef {import('./view.js').View} View
 * @typedef {ReturnType<typeof createViewer>} Viewer
 */

/** Pixels of wheel movement at the end of a page that turn to the next one. */
const WHEEL_TO_TURN = 120;

/**
 * Shows a document.
 *
 * @param {object} options
 * @param {HTMLDivElement} options.container The scrolling element, positioned absolutely, with one
 *   empty `div` inside.
 * @param {import('./engine.js').Pdf} options.pdf The document.
 * @param {View} options.view How to show it.
 * @param {(change: Partial<View>) => void} options.onChange Called when the view changes, also by
 *   scrolling.
 * @param {(url: string) => void} options.onLink Called when a link to somewhere else is chosen.
 * @param {(layers: import('./mark-layers.js').MarkLayer[]) => void} options.onLayers Called when
 *   other pages are drawn. Each has a layer for marks.
 * @returns Actions of the viewer.
 */
export function createViewer({ container, pdf, view, onChange, onLink, onLayers }) {
  const stop = new AbortController();
  const eventBus = new EventBus();
  const linkService = new PDFLinkService({ eventBus, ignoreDestinationZoom: true });
  // Links to other places are never followed by the web view itself. The real address is only in the
  // title, so no way of clicking can reach it.
  linkService.addLinkAttributes = (link, url) => {
    link.href = '#';
    link.title = url;
    link.onclick = () => {
      onLink(url);
      return false;
    };
    link.onauxclick = () => false;
  };
  const viewer = new PDFViewer({
    container,
    eventBus,
    linkService,
    // Makes no form fields, but leaves out what `mark-layers.js` hides and draws what `forms.js` says.
    annotationMode: AnnotationMode.ENABLE_STORAGE,
    imageResourcesPath: `${ASSETS}legacy/web/images/`,
    annotationEditorMode: AnnotationEditorType.DISABLE,
    enableAutoLinking: false,
    // Missing in the types of PDF.js, but the only way to stop its listeners.
    .../** @type {{}} */ ({ abortSignal: stop.signal }),
  });
  linkService.setViewer(viewer);

  let layout = view.layout;
  let isReady = false;
  let whenReady = () => {};
  const report = (/** @type {Partial<View>} */ change) => {
    if (isReady && !stop.signal.aborted) onChange(change);
  };

  const applyLayout = () => {
    viewer.scrollMode = layout === 'single' ? ScrollMode.PAGE : ScrollMode.VERTICAL;
    viewer.spreadMode = layout === 'two' ? SpreadMode.ODD : SpreadMode.NONE;
  };
  // PDF.js learns only a moment later where the pages were scrolled to, and goes back to the place it
  // knows when the size changes. Without this, a jump just before zooming would be lost.
  const keepPlace = () => {
    if (isReady) viewer.update();
  };
  const applyZoom = (/** @type {Zoom} */ zoom) => {
    keepPlace();
    if (typeof zoom === 'number') {
      viewer.currentScale = Math.min(LARGEST_SCALE, Math.max(SMALLEST_SCALE, zoom));
    } else {
      viewer.currentScaleValue = zoom;
    }
  };

  // Works out "fit width" and the other rules again.
  const followWindow = () => {
    const rule = viewer.currentScaleValue;
    if (Number.isNaN(Number(rule))) viewer.currentScaleValue = rule;
  };

  eventBus.on('pagesinit', () => {
    // PDF.js takes the layers as they are chosen only from now on.
    viewer.optionalContentConfigPromise = getLayerConfig(pdf);
    applyLayout();
    viewer.pagesRotation = view.rotation;
    applyZoom(view.zoom);
    if (view.place) showPlace(view.place);
    else if (view.page > 1) viewer.currentPageNumber = view.page;
    else container.scrollTop = 0;
    isReady = true;
    report({ scale: viewer.currentScale, page: viewer.currentPageNumber });
    whenReady();
  });
  eventBus.on('pagechanging', () => report({ page: viewer.currentPageNumber }));
  eventBus.on('scalechanging', (/** @type {{ scale: number, presetValue?: string }} */ event) =>
    report({
      scale: event.scale,
      zoom: /** @type {Zoom} */ (
        ['auto', 'page-width', 'page-fit'].includes(event.presetValue ?? '')
          ? event.presetValue
          : event.scale
      ),
    }),
  );
  eventBus.on('rotationchanging', () => report({ rotation: viewer.pagesRotation }));
  eventBus.on(
    'updateviewarea',
    (/** @type {{ location: { pageNumber: number, left: number, top: number } }} */ event) => {
      const { pageNumber, left, top } = event.location;
      report({ place: { page: pageNumber, left, top } });
    },
  );
  // Rules such as "fit width" follow the size of the window.
  const resize = new ResizeObserver(() => {
    if (!isReady || stop.signal.aborted) return;
    followWindow();
    viewer.update();
  });
  resize.observe(container);

  /**
   * Goes to a point on a page.
   *
   * @param {Place} place Where.
   */
  function showPlace({ page, left, top }) {
    viewer.scrollPageIntoView({
      pageNumber: page,
      destArray: [null, { name: 'XYZ' }, left, top, null],
      allowNegativeOffset: true,
    });
  }

  /**
   * Turns the page when only one is shown and its end is reached.
   *
   * @param {number} step 1 for the next page, -1 for the one before.
   * @returns {boolean} True when the page was turned.
   */
  function turnAtEnd(step) {
    if (layout !== 'single') return false;
    const { scrollTop, scrollHeight, clientHeight } = container;
    const isAtEnd = step > 0 ? scrollTop + clientHeight >= scrollHeight - 1 : scrollTop <= 0;
    if (!isAtEnd || !(step > 0 ? viewer.nextPage() : viewer.previousPage())) return false;
    container.scrollTop = step > 0 ? 0 : container.scrollHeight;
    return true;
  }

  const listen = { signal: stop.signal };
  container.addEventListener(
    'keydown',
    (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      // These keys belong to a field that has the focus.
      if (event.target instanceof Element && event.target.closest('input, select, textarea'))
        return;
      const isBackSpace = event.key === ' ' && event.shiftKey;
      const step = isBackSpace
        ? -1
        : { ArrowDown: 1, PageDown: 1, ' ': 1, ArrowUp: -1, PageUp: -1 }[event.key];
      if (step && turnAtEnd(step)) event.preventDefault();
      if (layout === 'single' && (event.key === 'Home' || event.key === 'End')) {
        event.preventDefault();
        viewer.currentPageNumber = event.key === 'Home' ? 1 : viewer.pagesCount;
      }
    },
    listen,
  );
  let turning = 0;
  container.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || event.metaKey) {
        // Also what a pinch on a touchpad sends.
        event.preventDefault();
        const pixels =
          event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? event.deltaY : event.deltaY * 30;
        keepPlace();
        const factor = Math.exp(-Math.max(-100, Math.min(100, pixels)) / 400);
        viewer.updateScale({
          scaleFactor: factor,
          origin: [event.clientX, event.clientY],
          drawingDelay: 300,
        });
        return;
      }
      if (layout !== 'single' || event.deltaY === 0) return;
      const { scrollTop, scrollHeight, clientHeight } = container;
      const isAtEnd =
        event.deltaY > 0 ? scrollTop + clientHeight >= scrollHeight - 1 : scrollTop <= 0;
      turning = isAtEnd && turning * event.deltaY >= 0 ? turning + event.deltaY : 0;
      if (Math.abs(turning) < WHEEL_TO_TURN) return;
      if (turnAtEnd(Math.sign(turning))) event.preventDefault();
      turning = 0;
    },
    { ...listen, passive: false },
  );

  viewer.setDocument(pdf);
  linkService.setDocument(pdf, null);

  // Goes to a page, from 1.
  const showPage = (/** @type {number} */ page) => {
    viewer.currentPageNumber = Math.min(viewer.pagesCount, Math.max(1, page));
  };

  // Shows the layers as they are chosen now. PDF.js looks again only for a new promise.
  const updateLayers = async () => {
    const config = await getLayerConfig(pdf);
    if (!stop.signal.aborted) viewer.optionalContentConfigPromise = Promise.resolve(config);
  };

  const layers = createMarkLayers({ container, eventBus, viewer, pdf, onLayers });
  void showUndrawnValues(pdf).then((pages) => {
    if (!stop.signal.aborted) layers.redraw(pages);
  });

  const highlight = createHighlights({ container, eventBus, showPage });
  // Goes to a mark, unless it can be seen already.
  const showMark = (
    /** @type {Pick<import('../native/marks.js').Mark, 'page' | 'rect'>} */ { page, rect },
  ) => {
    if (!layers.isVisible(page, rect)) layers.scrollTo(page, rect);
  };
  /**
   * Marks what a search found, and goes to the current match.
   *
   * @param {import('./text-search.js').Match[]} matches The matches in the text.
   * @param {import('./text-search.js').Match | null} current The current one, when it is there.
   * @param {Parameters<typeof showMark>[0] | null} mark The mark to go to, when it is in a comment.
   */
  const showMatches = (matches, current, mark) => {
    const show = () => {
      highlight(matches, current);
      if (mark) showMark(mark);
    };
    if (isReady) show();
    else whenReady = show;
  };

  const setLayout = (/** @type {Layout} */ next) => {
    if (next === layout) return;
    const page = viewer.currentPageNumber;
    layout = next;
    applyLayout();
    followWindow();
    viewer.currentPageNumber = page;
    report({ layout });
  };

  // Stops drawing and frees the pages. The document stays open.
  const destroy = () => {
    stop.abort();
    resize.disconnect();
    layers.destroy();
    viewer.setDocument(/** @type {any} */ (null));
    linkService.setDocument(null);
  };

  return {
    showPage,
    // Goes to the place of a heading, without its zoom.
    showDestination: (
      /** @type {number} */ page,
      /** @type {import('./outline.js').Destination} */ destination,
    ) =>
      viewer.scrollPageIntoView({
        pageNumber: page,
        destArray: destination,
        ignoreDestinationZoom: true,
      }),
    updateLayers,
    replaceMarks: layers.replace,
    redrawPages: layers.redraw,
    showMark,
    showMatches,
    nextPage: () => void viewer.nextPage(),
    previousPage: () => void viewer.previousPage(),
    zoomIn: () => {
      keepPlace();
      viewer.increaseScale();
    },
    zoomOut: () => {
      keepPlace();
      viewer.decreaseScale();
    },
    setZoom: applyZoom,
    setLayout,
    // Turns the view of all pages by a quarter to the right. The file does not change.
    rotate: () => {
      keepPlace();
      viewer.pagesRotation = (viewer.pagesRotation + 90) % 360;
    },
    focus: () => container.focus(),
    destroy,
  };
}
