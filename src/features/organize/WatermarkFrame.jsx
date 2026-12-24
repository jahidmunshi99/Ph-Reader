/**
 * @file The frame around a watermark that is being made: drag it, resize it at its corners and sides,
 * and turn it at the round handle. The arrow keys move it, and with Ctrl they resize it.
 */
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { toPage } from '../../services/pdf/mark-layers.js';
import { frameOf, fromPage, upright } from '../../services/stamps/layout.js';
import { changeDraft } from '../../stores/organize-store.js';

/** @typedef {import('../../services/pdf/mark-layers.js').MarkLayer} MarkLayer */

/** The corners and the middles of the sides: to the right and up, as parts of half the size. */
const HANDLES = /** @type {const} */ ([
  [-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0],
]); // prettier-ignore

/** @type {Record<string, [number, number]>} */
const WAYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };

/** The smallest and the largest width, as parts of the page. */
const [SMALLEST, LARGEST] = [0.05, 3];
/** An angle this near to a multiple of 45° becomes that, in degrees. */
const NEAR = 2;
/** Pixels between the frame and the handle for turning. */
const STEM = 26;

/**
 * Draws the frame.
 *
 * @param {object} props
 * @param {import('../../services/stamps/settings.js').Watermark} props.stamp The watermark.
 * @param {MarkLayer} props.layer The page on the screen.
 * @returns {import('react').JSX.Element} The frame.
 */
export function WatermarkFrame({ stamp, layer }) {
  const { t } = useTranslation();
  const page = upright(layer);
  const frame = frameOf(stamp, layer);
  const onMove = useFrameDrag(stamp, layer, 'move');
  const onResize = useFrameDrag(stamp, layer, 'resize');
  const onTurn = useFrameDrag(stamp, layer, 'turn');

  const onKeyDown = (/** @type {import('react').KeyboardEvent} */ event) => {
    const way = WAYS[event.key];
    if (!way || event.altKey) return;
    event.preventDefault();
    const step = event.shiftKey ? 0.1 : 0.01;
    if (event.ctrlKey || event.metaKey) {
      changeDraft({ width: widthOf(stamp.width + (way[0] || way[1]) * step) });
    } else {
      changeDraft({ x: part(stamp.x + way[0] * step), y: part(stamp.y + way[1] * step) });
    }
  };

  // A little larger than the words, as in the design.
  const [wide, high] = [(frame.width / page.width) * 100, (frame.height / page.height) * 100];
  // The layer can be turned with the view, but the frame is placed as the page is without that.
  const turnsOfView = layer.viewTurns * 90;
  const isLying = layer.viewTurns % 2 === 1;
  return (
    <div
      className="pointer-events-none absolute"
      style={{
        // As large as the page before the view was turned, in the middle of the layer.
        width: isLying ? `${(page.width / page.height) * 100}%` : '100%',
        height: isLying ? `${(page.height / page.width) * 100}%` : '100%',
        left: '50%',
        top: '50%',
        transform: `translate(-50%, -50%) rotate(${turnsOfView}deg)`,
      }}
    >
      <div
        role="group"
        tabIndex={0}
        aria-label={t('organize.watermark.frame')}
        data-watermark-frame
        className="frame pointer-events-auto cursor-move touch-none"
        style={{
          width: `${wide}%`,
          height: `${high}%`,
          left: `${stamp.x * 100}%`,
          top: `${(1 - stamp.y) * 100}%`,
          transform: `translate(-50%, -50%) rotate(${-stamp.angle}deg)`,
          outlineOffset: '6px',
        }}
        onKeyDown={onKeyDown}
        {...onMove}
      >
        <span
          aria-hidden="true"
          className="absolute left-1/2 w-0.5 -translate-x-1/2 bg-(--accent-on-page)"
          style={{ height: STEM - 6, top: -STEM }}
        />
        <span
          data-handle="turn"
          className="handle round cursor-grab"
          style={{ left: '50%', top: -STEM }}
          {...onTurn}
        />
        {HANDLES.map(([side, edge]) => (
          <span
            key={`${side} ${edge}`}
            data-handle={`${side},${edge}`}
            className="handle cursor-nwse-resize"
            style={{
              left: `calc(${((side + 1) / 2) * 100}% + ${side * 7}px)`,
              top: `calc(${((1 - edge) / 2) * 100}% - ${edge * 7}px)`,
            }}
            {...onResize}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * Lets the pointer move, resize or turn the watermark.
 *
 * @param {import('../../services/stamps/settings.js').Watermark} stamp The watermark.
 * @param {MarkLayer} layer The page on the screen.
 * @param {'move' | 'resize' | 'turn'} use What the pointer does.
 * @returns {import('react').HTMLAttributes<HTMLElement>} Handlers for the element.
 */
function useFrameDrag(stamp, layer, use) {
  const start = useRef(
    /** @type {{ point: [number, number], stamp: typeof stamp } | null} */ (null),
  );
  const page = upright(layer);
  const pointOf = (/** @type {import('react').PointerEvent} */ event) =>
    fromPage(layer, toPage(layer, event.clientX, event.clientY));
  const stop = () => {
    start.current = null;
  };
  return {
    onPointerDown: (event) => {
      if (event.button !== 0) return;
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      start.current = { point: pointOf(event), stamp };
    },
    onPointerMove: (event) => {
      if (!start.current) return;
      const { point: before, stamp: first } = start.current;
      const now = pointOf(event);
      // Both points as seen from the middle of the watermark.
      const [x, y] = [first.x * page.width, first.y * page.height];
      const [ax, ay, bx, by] = [before[0] - x, before[1] - y, now[0] - x, now[1] - y];
      if (use === 'move') {
        changeDraft({
          x: part(first.x + (bx - ax) / page.width),
          y: part(first.y + (by - ay) / page.height),
        });
      } else if (use === 'resize') {
        changeDraft({ width: widthOf((first.width * Math.hypot(bx, by)) / Math.hypot(ax, ay)) });
      } else {
        const turned = ((Math.atan2(by, bx) - Math.atan2(ay, ax)) * 180) / Math.PI;
        changeDraft({ angle: angleOf(first.angle + turned) });
      }
    },
    onPointerUp: stop,
    onPointerCancel: stop,
  };
}

/**
 * Keeps a place on the page.
 *
 * @param {number} value The place as a part of the page.
 * @returns {number} From 0 to 1.
 */
function part(value) {
  return Math.min(1, Math.max(0, value));
}

/**
 * Keeps a width useful.
 *
 * @param {number} value The width as a part of the page.
 * @returns {number} The width.
 */
function widthOf(value) {
  return Math.min(LARGEST, Math.max(SMALLEST, value));
}

/**
 * Makes an angle a whole number from -179 to 180, and helps to hit the usual ones.
 *
 * @param {number} value Degrees.
 * @returns {number} Degrees.
 */
function angleOf(value) {
  const usual = Math.round(value / 45) * 45;
  const angle = Math.round(Math.abs(value - usual) < NEAR ? usual : value);
  return ((((angle + 179) % 360) + 360) % 360) - 179;
}
