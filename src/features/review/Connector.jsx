/**
 * @file The dashed line from the chosen mark to its comment.
 */
import { useEffect, useRef } from 'react';
import { useReviewStore } from '../../stores/review-store.js';

/**
 * Draws the line over the parent element, which must hold the pages and the comments.
 *
 * @returns {import('react').JSX.Element | null} The line, or nothing without a chosen mark.
 */
export function Connector() {
  const selectedId = useReviewStore((state) => state.selectedId);
  const svg = useRef(/** @type {SVGSVGElement | null} */ (null));
  useEffect(() => {
    const area = svg.current?.parentElement;
    if (!area) return undefined;
    let frame = 0;
    // Both ends move by scrolling, zooming, and when comments get longer, so it looks every time.
    const draw = () => {
      frame = requestAnimationFrame(draw);
      place(area, svg.current);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [selectedId]);
  if (!selectedId) return null;
  return (
    <svg
      ref={svg}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full text-accent-on-page"
    >
      <path fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 3" />
      <circle r="3.5" fill="currentColor" />
    </svg>
  );
}

/**
 * Moves the line to where its ends are now.
 *
 * @param {Element} area What it is drawn over.
 * @param {SVGSVGElement | null} svg The line.
 */
function place(area, svg) {
  if (!svg) return;
  const mark = area.querySelector('.mark-layer [data-frame]');
  const page = mark?.closest('.page');
  const card = area.querySelector('[data-active]');
  const pages = page?.closest('[data-region]')?.getBoundingClientRect();
  const list = card?.closest('[data-region]')?.getBoundingClientRect();
  const from = mark?.getBoundingClientRect();
  const to = card?.getBoundingClientRect();
  const box = area.getBoundingClientRect();
  const isShown =
    from && to && page && pages && list &&
    from.top < pages.bottom && from.bottom > pages.top &&
    to.top + 20 < list.bottom && to.top + 20 > list.top; // prettier-ignore
  svg.style.visibility = isShown ? 'visible' : 'hidden';
  if (!isShown) return;
  const right = Math.min(page.getBoundingClientRect().right, pages.right);
  const [x1, y1] = [right - box.left, from.top + Math.min(from.height / 2, 12) - box.top];
  const [x2, y2] = [to.left - box.left, to.top + 20 - box.top];
  svg.querySelector('path')?.setAttribute('d', `M${x1} ${y1}L${x2} ${y2}`);
  svg.querySelector('circle')?.setAttribute('cx', String(x1));
  svg.querySelector('circle')?.setAttribute('cy', String(y1));
}
