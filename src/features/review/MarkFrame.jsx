/**
 * @file The frame around the chosen mark. It has the keyboard focus for moving and resizing, and
 * handles for the mouse.
 */
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  handlesOf,
  isMovable,
  moveMark,
  resizeMark,
  turnBack,
} from '../../services/marks/geometry.js';
import { changeMark } from '../../stores/edits-store.js';
import { selectMark } from '../../stores/review-store.js';
import { placeStyle, useDrag } from './on-page.js';
import { removeMark } from './review-actions.js';

/**
 * @typedef {import('../../services/native/marks.js').Mark} Mark
 * @typedef {import('../../services/pdf/mark-layers.js').MarkLayer} MarkLayer
 */

/** Ways of the arrow keys, to the right and up. */
const WAYS = /** @type {Record<string, [number, number]>} */ ({
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
});

/**
 * Draws the frame.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {Mark} props.mark The mark.
 * @param {MarkLayer} props.layer The page.
 * @param {boolean} props.mayEdit Whether it can be changed.
 * @param {(mark: Mark | null) => void} props.onDraft Shows the mark in another place.
 * @returns {import('react').JSX.Element} The frame.
 */
export function MarkFrame({ id, mark, layer, mayEdit, onDraft }) {
  const { t } = useTranslation();
  const frame = useRef(/** @type {HTMLDivElement | null} */ (null));
  const canMove = mayEdit && isMovable(mark);
  const seenTurns = layer.turns + layer.viewTurns;

  const onKeyDown = (/** @type {import('react').KeyboardEvent} */ event) => {
    const way = WAYS[event.key];
    if (way && canMove && !event.altKey) {
      event.preventDefault();
      const step = event.shiftKey ? 10 : 1;
      const by = turnBack([way[0] * step, way[1] * step], seenTurns);
      const isResizing = event.ctrlKey || event.metaKey;
      // The corner that the person sees at the bottom right.
      const corner = /** @type {[-1 | 1, -1 | 1]} */ (turnBack([1, -1], seenTurns));
      const canResize = handlesOf(mark).length > 0;
      if (!isResizing) changeMark(id, moveMark(mark, by, layer.box));
      else if (canResize) changeMark(id, resizeMark(mark, corner, by));
    } else if ((event.key === 'Delete' || event.key === 'Backspace') && mayEdit) {
      event.preventDefault();
      removeMark(id, mark.id);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      selectMark(mark.id, true);
    } else if (event.key === 'Escape') {
      const area = frame.current?.closest('[data-region]');
      if (area instanceof HTMLElement) area.focus({ preventScroll: true });
      selectMark(null);
    }
  };
  return (
    <div
      ref={frame}
      data-frame={mark.id}
      role="group"
      tabIndex={0}
      aria-label={t(canMove ? 'review.frameMovable' : 'review.frame', {
        kind: t(`review.kind.${mark.kind}`),
        page: layer.position,
      })}
      style={placeStyle(layer, mark.rect)}
      className="frame"
      onKeyDown={onKeyDown}
    >
      {canMove &&
        handlesOf(mark).map((handle) => (
          <Handle
            key={handle.join()}
            handle={handle}
            mark={mark}
            layer={layer}
            onDraft={onDraft}
            onDone={(changed) => changeMark(id, changed)}
          />
        ))}
    </div>
  );
}

/**
 * A handle that changes the size.
 *
 * @param {object} props
 * @param {[-1 | 0 | 1, -1 | 0 | 1]} props.handle Which one.
 * @param {Mark} props.mark The mark.
 * @param {MarkLayer} props.layer The page.
 * @param {(mark: Mark | null) => void} props.onDraft Shows the mark with another size.
 * @param {(mark: Mark) => void} props.onDone Gives it that size.
 * @returns {import('react').JSX.Element} The handle.
 */
function Handle({ handle, mark, layer, onDraft, onDone }) {
  // The mark changes while it is dragged, but the way is counted from the beginning.
  const start = useRef(mark);
  const drag = useDrag(layer, (by, isEnd) => {
    const changed = resizeMark(start.current, handle, by);
    onDraft(isEnd ? null : changed);
    if (isEnd) onDone(changed);
  });
  const [left, bottom, right, top] = mark.rect;
  const [side, edge] = handle;
  const point = mark.line
    ? mark.line.slice(side < 0 ? 0 : 2, side < 0 ? 2 : 4)
    : [left + ((side + 1) / 2) * (right - left), bottom + ((edge + 1) / 2) * (top - bottom)];
  const [x = 0, y = 0] = point;
  const [px, py] = [(x - left) / (right - left), (y - bottom) / (top - bottom)];
  // From the page to what the person sees.
  const seen = [
    [px, 1 - py],
    [py, px],
    [1 - px, py],
    [1 - py, 1 - px],
  ][(layer.turns + layer.viewTurns) % 4] ?? [px, py];
  const [sx = 0, sy = 0] = seen;
  const isRising = (sx - 0.5) * (sy - 0.5) < 0;
  const cursor =
    sx === 0.5 ? 'ns-resize' : sy === 0.5 ? 'ew-resize' : isRising ? 'nesw-resize' : 'nwse-resize';
  return (
    <span
      className="handle"
      style={{ left: `${sx * 100}%`, top: `${sy * 100}%`, cursor }}
      {...drag}
      onPointerDown={(event) => {
        start.current = mark;
        drag.onPointerDown(event);
      }}
    />
  );
}
