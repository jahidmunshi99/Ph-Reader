/**
 * @file The marks over the pages: draws those that are not in the file yet, and in Review lets the
 * person choose, make, move and resize them.
 */
import { useEffect, useEffectEvent, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { isOnWords, moveMark, sizeOf } from '../../services/marks/geometry.js';
import { toPage, toScreen } from '../../services/pdf/mark-layers.js';
import { startEdits, useEditsStore } from '../../stores/edits-store.js';
import { selectMark, takeTool, useReviewStore } from '../../stores/review-store.js';
import { useWindowStore } from '../../stores/window-store.js';
import { withViewer } from '../reader/reader-actions.js';
import { PageMarks } from './PageMarks.jsx';
import {
  focusFrame,
  isWordTool,
  markBetween,
  markChosenWords,
  putMark,
  registerLayers,
  turnBack,
} from './review-actions.js';

/**
 * Draws the marks of all pages that are shown.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The document.
 * @param {import('../../services/pdf/mark-layers.js').MarkLayer[]} props.layers The pages.
 * @param {import('react').RefObject<HTMLElement | null>} props.area The scrolling page area.
 * @returns {import('react').ReactNode} The marks.
 */
export function MarkLayers({ document, layers, area }) {
  const { id, mayComment } = document;
  const isReview = useWindowStore((state) => state.workspace === 'review');
  const now = useEditsStore((state) => state[id]?.now);
  const tool = useReviewStore((state) => state.tool);
  const selectedId = useReviewStore((state) => state.selectedId);

  useEffect(() => registerLayers(layers), [layers]);
  useEffect(() => {
    if (isReview) void startEdits(id);
  }, [isReview, id]);
  useEffect(() => {
    if (now) withViewer((viewer) => viewer.replaceMarks(now.replaced, now.touched));
  }, [now, layers]);

  const onClick = useEffectEvent((/** @type {MouseEvent} */ event) => {
    if (!isReview || tool || !now || !(event.target instanceof Element)) return;
    // The marks and their handles take care of themselves.
    if (event.target.closest('.mark-layer, a')) return;
    if (!window.getSelection()?.isCollapsed) return;
    const layer = layers.find(({ element }) => {
      const box = element.getBoundingClientRect();
      return (
        event.clientX >= box.left &&
        event.clientX <= box.right &&
        event.clientY >= box.top &&
        event.clientY <= box.bottom
      );
    });
    const point = layer && toPage(layer, event.clientX, event.clientY);
    const mark =
      point && now.marks.findLast((item) => item.page === layer.page && isOnWords(item, point));
    selectMark(mark?.id ?? null);
    if (mark) focusFrame(mark.id);
  });
  const onPointerUp = useEffectEvent(() => {
    // The browser finishes choosing words only after this event.
    if (isReview && isWordTool(tool)) setTimeout(() => void markChosenWords(tool));
  });
  const placeInMiddle = (/** @type {Parameters<typeof markBetween>[0]} */ tool) => {
    const box = area.current?.getBoundingClientRect();
    const layer = layers.find(({ page }) => page === document.view.page);
    if (!box || !layer) return;
    const page = toScreen(layer, layer.box);
    const middle = (/** @type {[number, number, number, number]} */ [a, b, c, d]) =>
      (Math.max(a, c) + Math.min(b, d)) / 2;
    const point = toPage(
      layer,
      middle([box.left, box.right, page.left, page.right]),
      middle([box.top, box.bottom, page.top, page.bottom]),
    );
    const mark = markBetween(tool, layer, point, point);
    const { width, height } = sizeOf(mark.rect, layer.turns);
    const [dx, dy] = tool === 'stamp' ? [0, 0] : turnBack([-width / 2, height / 2], layer.turns);
    void putMark(id, moveMark(mark, [dx, dy], layer.box));
  };

  const onKeyDown = useEffectEvent((/** @type {KeyboardEvent} */ event) => {
    if (!isReview || event.target !== area.current) return;
    if (event.key === 'Escape') {
      takeTool(null);
    } else if (event.key === 'Enter' && tool && !isWordTool(tool) && tool !== 'drawing') {
      event.preventDefault();
      placeInMiddle(tool);
    }
  });
  useEffect(() => {
    const element = area.current;
    if (!element) return undefined;
    const stop = new AbortController();
    const { signal } = stop;
    element.addEventListener('click', (event) => onClick(event), { signal });
    element.addEventListener('pointerup', () => onPointerUp(), { signal });
    element.addEventListener('keydown', (event) => onKeyDown(event), { signal });
    return () => stop.abort();
  }, [area]);

  const byPage = useMemo(() => Map.groupBy(now?.marks ?? [], ({ page }) => page), [now]);
  if (!now) return null;
  return layers.map((layer) =>
    createPortal(
      <PageMarks
        id={id}
        layer={layer}
        marks={byPage.get(layer.page) ?? NONE}
        drawn={now.drawn}
        isReview={isReview}
        tool={isReview && mayComment ? tool : null}
        mayChange={mayComment}
        selectedId={isReview ? selectedId : null}
      />,
      layer.element,
      layer.page,
    ),
  );
}

/** @type {import('../../services/native/marks.js').Mark[]} */
const NONE = [];
