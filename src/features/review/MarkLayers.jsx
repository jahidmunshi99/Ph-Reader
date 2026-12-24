/**
 * @file The marks and objects over the pages: draws those that are not in the file yet, and lets the
 * person choose, make, move and resize them: marks in Review and objects in Edit.
 */
import { useEffect, useEffectEvent, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { isObject, isOnWords, moveMark, sizeOf, turnBack } from '../../services/marks/geometry.js';
import { toPage } from '../../services/pdf/mark-layers.js';
import { startEdits, useEditsStore } from '../../stores/edits-store.js';
import { selectMark, takeTool, useReviewStore } from '../../stores/review-store.js';
import { useWindowStore } from '../../stores/window-store.js';
import { withViewer } from '../reader/reader-actions.js';
import { objectBetween } from '../edit/edit-actions.js';
import { PageMarks } from './PageMarks.jsx';
import {
  focusFrame,
  isWordTool,
  markBetween,
  markChosenWords,
  middleOf,
  putMark,
  registerLayers,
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
  const { id, mayComment, mayEdit } = document;
  const workspace = useWindowStore((state) => state.workspace);
  const isReview = workspace === 'review';
  const isEdit = workspace === 'edit';
  const isInUse = isReview || isEdit;
  const mayChange = isEdit ? mayEdit : mayComment;
  const now = useEditsStore((state) => state[id]?.now);
  const tool = useReviewStore((state) => state.tool);
  const selectedId = useReviewStore((state) => state.selectedId);

  useEffect(() => registerLayers(layers), [layers]);
  useEffect(() => {
    if (isInUse) void startEdits(id);
  }, [isInUse, id]);
  useEffect(() => {
    if (now) withViewer((viewer) => viewer.replaceMarks(now.replaced, now.touched));
  }, [now, layers]);

  // A click beside words that are being written only finishes them; they stay chosen.
  const wasWriting = useRef(false);
  const onClick = useEffectEvent((/** @type {MouseEvent} */ event) => {
    if (wasWriting.current || !isInUse || tool || !now || !(event.target instanceof Element))
      return;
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
    const mark = isReview
      ? now.marks.findLast(
          (item) => point && !isObject(item) && item.page === layer.page && isOnWords(item, point),
        )
      : undefined;
    selectMark(mark?.id ?? null);
    if (mark) focusFrame(mark.id);
  });
  const onPointerUp = useEffectEvent(() => {
    // The browser finishes choosing words only after this event.
    if (isReview && isWordTool(tool)) setTimeout(() => void markChosenWords(tool));
  });
  const placeInMiddle = (
    /** @type {Parameters<typeof objectBetween>[0] | 'note' | 'stamp'} */ tool,
  ) => {
    const found = middleOf(document.view.page);
    if (!found) return;
    const { layer, point } = found;
    const mark =
      tool === 'note' || tool === 'stamp' || (tool !== 'cover' && !isEdit)
        ? markBetween(tool, layer, point, point)
        : objectBetween(tool, layer, point, point);
    const { width, height } = sizeOf(mark.rect, layer.turns);
    const [dx, dy] = tool === 'stamp' ? [0, 0] : turnBack([-width / 2, height / 2], layer.turns);
    void putMark(id, moveMark(mark, [dx, dy], layer.box));
  };

  const onKeyDown = useEffectEvent((/** @type {KeyboardEvent} */ event) => {
    if (!isInUse || event.target !== area.current) return;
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
    element.addEventListener(
      'pointerdown',
      () => {
        wasWriting.current = element.querySelector('.text-editor') !== null;
      },
      { signal, capture: true },
    );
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
        workspace={isReview ? 'review' : isEdit ? 'edit' : null}
        tool={isInUse && mayChange ? tool : null}
        mayChange={mayChange}
        selectedId={isInUse ? selectedId : null}
      />,
      layer.element,
      layer.page,
    ),
  );
}

/** @type {import('../../services/native/marks.js').Mark[]} */
const NONE = [];
