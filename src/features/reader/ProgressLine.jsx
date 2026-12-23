/**
 * @file The progress line of the focus column (S04): how far the reader is, with a mark for every
 * main heading. It takes the place of the scroll bar.
 */
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { sectionAt } from '../../services/pdf/outline.js';
import { classNames } from '../../utils/class-names.js';
import { withViewer } from './reader-actions.js';

/** @typedef {import('../../services/pdf/outline.js').Section} Section */

/**
 * Draws the line at the right edge of the pages.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The document.
 * @param {Section[]} props.sections The main sections.
 * @param {Section[]} props.all Every section in reading order.
 * @returns {import('react').JSX.Element} The line.
 */
export function ProgressLine({ document, sections, all }) {
  const { t } = useTranslation();
  const line = useRef(/** @type {HTMLDivElement | null} */ (null));
  const { pageCount: count, view } = document;
  const { page } = view;
  const section = sectionAt(all, page);
  const title = section?.isBeginning ? t('reader.beginning') : section?.title;
  const placeOf = (/** @type {number} */ page) =>
    count === 1 ? '0%' : `${((page - 1) / (count - 1)) * 100}%`;
  const show = (/** @type {number} */ next) => {
    const wanted = Math.min(count, Math.max(1, next));
    if (wanted !== page) withViewer((viewer) => viewer.showPage(wanted));
  };
  const showAt = (/** @type {import('react').PointerEvent} */ event) => {
    const box = line.current?.getBoundingClientRect();
    if (box) show(1 + Math.round(((event.clientY - box.top) / box.height) * (count - 1)));
  };
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={t('reader.progress.name')}
      aria-valuemin={1}
      aria-valuemax={count}
      aria-valuenow={page}
      aria-valuetext={t(title ? 'reader.progress.placeIn' : 'reader.progress.place', {
        page,
        count,
        title,
      })}
      onKeyDown={(event) => {
        const next = {
          ArrowDown: page + 1,
          ArrowRight: page + 1,
          ArrowUp: page - 1,
          ArrowLeft: page - 1,
          PageDown: page + 10,
          PageUp: page - 10,
          Home: 1,
          End: count,
        }[event.key];
        if (next === undefined || event.ctrlKey || event.metaKey || event.altKey) return;
        event.preventDefault();
        show(next);
      }}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        showAt(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) showAt(event);
      }}
      className="group absolute inset-y-0 right-1 z-10 w-6 touch-none py-3 outline-none"
    >
      <div ref={line} className="relative mx-auto h-full w-1.5 rounded-full bg-surface-chrome">
        <span
          className="absolute inset-x-0 top-0 rounded-full bg-accent-base"
          style={{ height: placeOf(page) }}
        />
        {sections.map(
          ({ id, from }) =>
            from && (
              <span
                key={id}
                className="absolute -inset-x-1 h-0.5 bg-surface-rail"
                style={{ top: placeOf(from) }}
              />
            ),
        )}
        <span
          className="absolute left-1/2 size-3.5 -translate-1/2 rounded-full border-2 border-surface-raised bg-accent-base outline-2 outline-offset-1 outline-transparent group-focus-visible:outline-accent-base"
          style={{ top: placeOf(page) }}
        />
        <span
          aria-hidden="true"
          className={classNames(
            'pointer-events-none absolute right-4 max-w-60 truncate rounded-control border border-line-divider bg-surface-raised px-2.5 py-1 whitespace-nowrap text-primary shadow-popover',
            'max-compact:hidden max-compact:group-hover:block max-compact:group-focus-visible:block',
          )}
          style={{ top: `clamp(0px, calc(${placeOf(page)} - 14px), calc(100% - 28px))` }}
        >
          {title ? t('reader.progress.here', { title, page }) : t('reader.pageNumber', { page })}
        </span>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-4 bottom-0 rounded-key bg-surface-raised px-1.5 text-small font-semibold max-compact:hidden"
        >
          {t('reader.percent', { value: Math.round((page / count) * 100) })}
        </span>
      </div>
    </div>
  );
}
