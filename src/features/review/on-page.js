/**
 * @file Helps parts that lie on a page: where they stand and how far they are dragged.
 */
import { useRef } from 'react';
import { toLayer, toPage } from '../../services/pdf/mark-layers.js';

/**
 * @typedef {import('../../services/native/marks.js').Mark} Mark
 * @typedef {import('../../services/pdf/mark-layers.js').MarkLayer} MarkLayer
 */

/**
 * Follows the pointer from pressing to letting go.
 *
 * @param {MarkLayer} layer The page.
 * @param {(by: [number, number], isEnd: boolean) => void} onDrag Called with the way in the units of
 *   the page. A click without moving calls nothing.
 * @returns {{ onPointerDown: import('react').PointerEventHandler,
 *   onPointerMove: import('react').PointerEventHandler,
 *   onPointerUp: import('react').PointerEventHandler,
 *   onPointerCancel: import('react').PointerEventHandler }} Handlers for the element.
 */
export function useDrag(layer, onDrag) {
  const from = useRef(/** @type {{ x: number, y: number, hasMoved: boolean } | null} */ (null));
  const wayTo = (/** @type {import('react').PointerEvent} */ event) => {
    const [x1, y1] = toPage(layer, from.current?.x ?? 0, from.current?.y ?? 0);
    const [x2, y2] = toPage(layer, event.clientX, event.clientY);
    return /** @type {[number, number]} */ ([x2 - x1, y2 - y1]);
  };
  const finish = (/** @type {import('react').PointerEvent} */ event) => {
    if (from.current?.hasMoved) onDrag(wayTo(event), true);
    from.current = null;
  };
  return {
    onPointerDown: (event) => {
      if (event.button !== 0) return;
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      from.current = { x: event.clientX, y: event.clientY, hasMoved: false };
    },
    onPointerMove: (event) => {
      const start = from.current;
      if (!start) return;
      // A hand that shakes a little does not move anything.
      start.hasMoved ||= Math.hypot(event.clientX - start.x, event.clientY - start.y) > 3;
      if (start.hasMoved) onDrag(wayTo(event), false);
    },
    onPointerUp: finish,
    onPointerCancel: finish,
  };
}

/**
 * Writes a place on a page as a style.
 *
 * @param {MarkLayer} layer The page.
 * @param {Mark['rect']} rect The place.
 * @returns {import('react').CSSProperties} The style.
 */
export function placeStyle(layer, rect) {
  const { left, top, width, height } = toLayer(layer, rect);
  const percent = (/** @type {number} */ part) => `${part * 100}%`;
  return {
    left: percent(left),
    top: percent(top),
    width: percent(width),
    height: percent(height),
  };
}
