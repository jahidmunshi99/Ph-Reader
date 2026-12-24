/**
 * @file The places marked for redaction, over the pages. They stay readable until the new file is
 * made, so that they never look finished (S15).
 */
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Tooltip } from '../../components/common/Tooltip.jsx';
import { Button } from 'react-aria-components';
import { rectAround, turnBack } from '../../services/marks/geometry.js';
import { toPage } from '../../services/pdf/mark-layers.js';
import {
  addMarks,
  marksOf,
  placeRedactMark,
  removeMarks,
  useRedactStore,
} from '../../stores/redact-store.js';
import { useWindowStore } from '../../stores/window-store.js';
import { placeStyle } from '../review/on-page.js';
import { middleOf } from '../review/review-actions.js';
import { markWords } from './redact-actions.js';

/**
 * @typedef {import('../../services/pdf/mark-layers.js').MarkLayer} MarkLayer
 * @typedef {import('../../stores/redact-store.js').RedactMark} RedactMark
 * @typedef {import('../../stores/redact-store.js').Rect} Rect
 */

/** The smallest side of an area in points; less is a click. */
const SMALLEST = 3;
/** Half the width and height of an area that was made with the keyboard. */
const FIRST = [70, 20];

/** @type {Record<string, [number, number]>} */
const WAYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };

/**
 * Draws the marks of all pages that are shown, in Protect only.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The document.
 * @param {MarkLayer[]} props.layers The pages.
 * @param {import('react').RefObject<HTMLElement | null>} props.area The scrolling page area.
 * @returns {import('react').ReactNode} The marks.
 */
export function RedactLayers({ document, layers, area }) {
  const { id } = document;
  const isProtect = useWindowStore((state) => state.workspace === 'protect');
  const marks = useRedactStore((state) => marksOf(state, id));
  const tool = useRedactStore((state) => state.tool);
  const selectedId = useRedactStore((state) => state.selectedId);

  const onPointerUp = useEffectEvent(() => {
    // The browser finishes choosing words only after this event.
    if (tool === 'text') setTimeout(markWords);
  });
  const onKeyDown = useEffectEvent((/** @type {KeyboardEvent} */ event) => {
    if (!tool || event.target !== area.current) return;
    if (event.key === 'Escape') {
      useRedactStore.setState({ tool: null });
    } else if (event.key === 'Enter' && tool === 'text') {
      markWords();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const found = middleOf(document.view.page);
      if (!found) return;
      const { layer, point } = found;
      const [dx, dy] = turnBack([FIRST[0] ?? 0, FIRST[1] ?? 0], layer.turns + layer.viewTurns);
      const rect = rectAround([point[0] - dx, point[1] - dy, point[0] + dx, point[1] + dy]);
      addMarks(id, [{ page: layer.page, rects: [rect], text: null }]);
      const made = marksOf(useRedactStore.getState(), id).at(-1);
      useRedactStore.setState({ tool: null, selectedId: made?.id ?? null });
      if (made) focusMark(made.id);
    }
  });
  useEffect(() => {
    const element = area.current;
    if (!element) return undefined;
    const stop = new AbortController();
    const { signal } = stop;
    element.addEventListener('pointerup', () => onPointerUp(), { signal });
    element.addEventListener('keydown', (event) => onKeyDown(event), { signal });
    return () => stop.abort();
  }, [area]);

  if (!isProtect) return null;
  return layers.map((layer) =>
    createPortal(
      <>
        {marks
          .filter(({ page }) => page === layer.page)
          .map((mark) => (
            <OnPage
              key={mark.id}
              id={id}
              mark={mark}
              layer={layer}
              isSelected={mark.id === selectedId}
            />
          ))}
        {tool === 'area' && <Paper id={id} layer={layer} />}
      </>,
      layer.element,
      `redact-${layer.page}`,
    ),
  );
}

/**
 * Puts the focus on a mark once it is drawn.
 *
 * @param {string} markId The mark.
 */
export function focusMark(markId) {
  requestAnimationFrame(() => {
    const element = window.document.querySelector(`[data-redact="${markId}"]`);
    if (element instanceof HTMLElement) element.focus({ preventScroll: true });
  });
}

/**
 * One mark. Its first place is a button; the others belong to it.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {RedactMark} props.mark The mark.
 * @param {MarkLayer} props.layer Its page.
 * @param {boolean} props.isSelected Whether it is the chosen one.
 * @returns {import('react').JSX.Element} The mark.
 */
function OnPage({ id, mark, layer, isSelected }) {
  const { t } = useTranslation();
  const isArea = mark.text === null;
  const select = () => useRedactStore.setState({ selectedId: mark.id });
  const onKeyDown = (/** @type {import('react').KeyboardEvent} */ event) => {
    const way = WAYS[event.key];
    const [rect] = mark.rects;
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      const area = event.currentTarget.closest('[data-region]');
      removeMarks(id, mark.id);
      if (area instanceof HTMLElement) area.focus({ preventScroll: true });
    } else if (way && isArea && rect) {
      event.preventDefault();
      const step = event.shiftKey ? 10 : 1;
      const turns = layer.turns + layer.viewTurns;
      const [dx, dy] = turnBack([way[0] * step, way[1] * step], turns);
      placeRedactMark(
        id,
        mark.id,
        event.ctrlKey || event.metaKey ? resize(rect, turns, dx, dy) : move(rect, dx, dy),
      );
    }
  };
  return (
    <>
      {mark.rects.map((rect, index) =>
        index === 0 ? (
          <Tooltip
            key="first"
            text={t('redact.marked')}
            detail={t(isArea ? 'redact.markedArea' : 'redact.markedText')}
          >
            <Button
              data-redact={mark.id}
              aria-label={t(isArea ? 'redact.areaOnPage' : 'redact.textOnPage', {
                text: mark.text,
                page: layer.position,
              })}
              aria-current={isSelected || undefined}
              onPress={select}
              onKeyDown={onKeyDown}
              style={placeStyle(layer, rect)}
              className="redact-mark"
            />
          </Tooltip>
        ) : (
          <span
            key={index}
            data-chosen={isSelected || undefined}
            aria-hidden="true"
            style={placeStyle(layer, rect)}
            className="redact-mark"
          />
        ),
      )}
    </>
  );
}

/**
 * Moves a place.
 *
 * @param {Rect} rect The place.
 * @param {number} dx To the right on the page.
 * @param {number} dy Upwards on the page.
 * @returns {Rect} The new one.
 */
function move([left, bottom, right, top], dx, dy) {
  return [left + dx, bottom + dy, right + dx, top + dy];
}

/**
 * Moves the corner that the person sees at the bottom right.
 *
 * @param {Rect} rect The place.
 * @param {number} turns Quarter turns of what the person sees.
 * @param {number} dx To the right on the page.
 * @param {number} dy Upwards on the page.
 * @returns {Rect} The new one, which is never too small.
 */
function resize([left, bottom, right, top], turns, dx, dy) {
  const [x, y] = turnBack([1, -1], turns);
  /** @type {Rect} */
  const next = [
    x < 0 ? Math.min(left + dx, right - SMALLEST) : left,
    y < 0 ? Math.min(bottom + dy, top - SMALLEST) : bottom,
    x < 0 ? right : Math.max(right + dx, left + SMALLEST),
    y < 0 ? top : Math.max(top + dy, bottom + SMALLEST),
  ];
  return next;
}

/**
 * Lies over the page while areas are marked.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {MarkLayer} props.layer The page.
 * @returns {import('react').JSX.Element} The surface.
 */
function Paper({ id, layer }) {
  const from = useRef(/** @type {[number, number] | null} */ (null));
  const [draft, setDraft] = useState(/** @type {Rect | null} */ (null));
  const rectTo = (/** @type {import('react').PointerEvent} */ event) => {
    const to = toPage(layer, event.clientX, event.clientY);
    const [left, bottom, right, top] = rectAround([...(from.current ?? to), ...to]);
    const [l, b, r, u] = layer.box;
    /** @type {Rect} */
    const rect = [Math.max(left, l), Math.max(bottom, b), Math.min(right, r), Math.min(top, u)];
    return rect;
  };
  const stop = () => {
    from.current = null;
    setDraft(null);
  };
  return (
    <div
      className="paper"
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        from.current = toPage(layer, event.clientX, event.clientY);
      }}
      onPointerMove={(event) => {
        if (from.current) setDraft(rectTo(event));
      }}
      onPointerUp={(event) => {
        if (!from.current) return;
        const rect = rectTo(event);
        stop();
        if (rect[2] - rect[0] < SMALLEST || rect[3] - rect[1] < SMALLEST) return;
        addMarks(id, [{ page: layer.page, rects: [rect], text: null }]);
      }}
      onPointerCancel={stop}
    >
      {draft && <span className="redact-mark" style={placeStyle(layer, draft)} />}
    </div>
  );
}
