/**
 * @file The frame of the crop tool. What is outside gets darker. The fields in the bar do the same with
 * the keyboard.
 */
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { boxOf, MILLIMETRE, SHORTEST } from '../../services/pdf/cropping.js';
import { toLayer, toPage } from '../../services/pdf/mark-layers.js';
import { fromPage, upright } from '../../services/stamps/layout.js';
import { changeTool } from '../../stores/organize-store.js';
import { classNames } from '../../utils/class-names.js';
import { placeStyle } from '../review/on-page.js';

/** The corners and the middles of the sides: to the right and up. */
const HANDLES = /** @type {const} */ ([
  [-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0],
]); // prettier-ignore

/**
 * Draws the frame.
 *
 * @param {object} props
 * @param {import('../../stores/organize-store.js').CropTool} props.tool The tool.
 * @param {import('../../services/pdf/mark-layers.js').MarkLayer} props.layer Its page.
 * @returns {import('react').JSX.Element | null} The frame.
 */
export function CropFrame({ tool, layer }) {
  const { t } = useTranslation();
  const { whole, turns, margins } = tool;
  const isDragging = useRef(false);
  const { width, height } = upright({ box: whole, turns });
  const box = boxOf(whole, turns, margins);
  if (!box) return null;
  const inner = toLayer(layer, box);
  const [x1, y1, x2, y2] = [
    inner.left,
    inner.top,
    inner.left + inner.width,
    inner.top + inner.height,
  ];
  const size = (/** @type {number} */ points) => Math.round(points / MILLIMETRE);

  const move = (
    /** @type {(typeof HANDLES)[number]} */ [side, edge],
    /** @type {import('react').PointerEvent} */ event,
  ) => {
    const point = toPage(layer, event.clientX, event.clientY);
    const [x, y] = fromPage({ box: whole, turns }, point);
    const within = (/** @type {number} */ value, /** @type {number} */ most) =>
      Math.min(Math.max(0, value), most - SHORTEST);
    const next = { ...margins };
    if (side < 0) next.left = within(x, width - margins.right);
    if (side > 0) next.right = within(width - x, width - margins.left);
    if (edge < 0) next.bottom = within(y, height - margins.top);
    if (edge > 0) next.top = within(height - y, height - margins.bottom);
    changeTool({ margins: next });
  };

  return (
    <>
      <svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
        <path
          d={`M0 0H1V1H0Z M${x1} ${y1}V${y2}H${x2}V${y1}Z`}
          fill="#000"
          fillOpacity="0.45"
          fillRule="evenodd"
        />
      </svg>
      <div
        role="img"
        aria-label={t('organize.crop.frame', {
          width: size(width - margins.left - margins.right),
          height: size(height - margins.top - margins.bottom),
        })}
        data-crop-frame
        style={placeStyle(layer, box)}
        className="frame"
      >
        <span
          className={classNames(
            'absolute left-1/2 -translate-x-1/2 rounded-control bg-(--accent-on-page) px-2 py-0.5 text-small font-semibold whitespace-nowrap text-(--page-paper)',
            // In a low frame it would lie on the words.
            inner.height > 0.2 ? 'bottom-3' : '-bottom-9',
          )}
        >
          {t('organize.crop.size', {
            width: size(width - margins.left - margins.right),
            height: size(height - margins.top - margins.bottom),
          })}
        </span>
        {HANDLES.map((handle) => {
          const [px, py] = seenPlace(handle, layer.viewTurns);
          return (
            <span
              key={handle.join()}
              data-handle={handle.join()}
              className="handle"
              style={{ left: `${px * 100}%`, top: `${py * 100}%`, cursor: cursorOf(px, py) }}
              onPointerDown={(event) => {
                if (event.button !== 0) return;
                event.stopPropagation();
                event.currentTarget.setPointerCapture(event.pointerId);
                isDragging.current = true;
              }}
              onPointerMove={(event) => isDragging.current && move(handle, event)}
              onPointerUp={() => {
                isDragging.current = false;
              }}
              onPointerCancel={() => {
                isDragging.current = false;
              }}
            />
          );
        })}
      </div>
    </>
  );
}

/**
 * Finds where a handle is on a view that is turned.
 *
 * @param {readonly [number, number]} handle The handle, to the right and up.
 * @param {number} viewTurns Quarter turns of the view to the right.
 * @returns {[number, number]} From the left and from the top, from 0 to 1.
 */
function seenPlace([side, edge], viewTurns) {
  let [x, y] = [side, -edge];
  for (let turn = 0; turn < viewTurns; turn++) [x, y] = [-y, x];
  return [(x + 1) / 2, (y + 1) / 2];
}

/**
 * Finds the pointer for a handle.
 *
 * @param {number} x From the left, from 0 to 1.
 * @param {number} y From the top.
 * @returns {string} Its name in CSS.
 */
export function cursorOf(x, y) {
  if (x === 0.5) return 'ns-resize';
  if (y === 0.5) return 'ew-resize';
  return (x - 0.5) * (y - 0.5) < 0 ? 'nesw-resize' : 'nwse-resize';
}
