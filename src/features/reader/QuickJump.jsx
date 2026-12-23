/**
 * @file Quick jump (S04, Ctrl+G): type a page number or a part of a heading and press Enter.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCommandView } from '../../app/commands/use-command.js';
import { Shortcut } from '../../components/common/Shortcut.jsx';
import { sectionAt } from '../../services/pdf/outline.js';
import { setQuickJump } from '../../stores/documents-store.js';
import { classNames } from '../../utils/class-names.js';
import { findSections, pageOf } from './navigator-rows.js';
import { goToSection, withViewer } from './reader-actions.js';
import { Thumbnail } from './Thumbnail.jsx';

/** @typedef {import('../../services/pdf/outline.js').Section} Section */

/** Headings and small pages that fit into the box. */
const SHOWN = 5;

/**
 * Draws the box. It takes the focus and gives it to the pages when it closes.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The document.
 * @param {Section[]} props.all Every section in reading order.
 * @returns {import('react').JSX.Element} The box.
 */
export function QuickJump({ document, all }) {
  const { t } = useTranslation();
  const listId = useId();
  const box = useRef(/** @type {HTMLDivElement | null} */ (null));
  const [query, setQuery] = useState('');
  const [moved, setMoved] = useState(/** @type {number | null} */ (null));
  const { keys } = useCommandView()('goToPage');
  const { id, pageCount, view } = document;

  const typed = pageOf(query, pageCount);
  const isEmpty = query.trim() === '';
  const headings = isEmpty
    ? nearHeadings(all, view.page)
    : findSections(all, query).slice(0, SHOWN);
  const pages = isEmpty || typed ? nearPages(typed ?? view.page, pageCount) : [];
  const count = headings.length + pages.length;
  const pageIndex = headings.length + pages.indexOf(typed ?? view.page);
  const start =
    typed || headings.length === 0 ? pageIndex : headingIndex(headings, isEmpty, all, view.page);
  const active = count === 0 ? -1 : Math.min(moved ?? start, count - 1);

  const close = () => {
    setQuickJump(false);
    withViewer((viewer) => viewer.focus());
  };
  const go = (/** @type {number} */ index) => {
    const section = headings[index];
    const page = pages[index - headings.length];
    if (section) goToSection(section);
    else if (page) withViewer((viewer) => viewer.showPage(page));
    else return;
    close();
  };

  useEffect(() => {
    const onPointerDown = (/** @type {PointerEvent} */ event) => {
      if (event.target instanceof Node && !box.current?.contains(event.target)) setQuickJump(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, []);

  const option = (/** @type {number} */ index) => ({
    id: `${listId}-${index}`,
    role: 'option',
    'aria-selected': index === active,
    onClick: () => go(index),
  });
  const title = 'px-1.5 pt-2 pb-1 text-small font-semibold text-secondary';
  return (
    <div
      ref={box}
      data-region
      role="search"
      aria-label={t('reader.jump.title')}
      className="absolute top-3 left-5 z-30 flex max-h-[calc(100%-1.5rem)] w-82.5 flex-col overflow-y-auto rounded-notification border border-line-control bg-surface-raised p-3 shadow-popover"
    >
      <div className="flex min-h-8 shrink-0 items-center gap-2 rounded-control border border-line-control px-2.5 focus-within:border-accent-base focus-within:outline focus-within:outline-accent-base">
        <input
          autoFocus
          role="combobox"
          aria-label={t('reader.jump.title')}
          aria-expanded={count > 0}
          aria-controls={listId}
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder={t('reader.jump.placeholder')}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setMoved(null);
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
            if (step && count > 0) setMoved((active + step + count) % count);
            else if (event.key === 'Enter') go(active);
            else if (event.key === 'Escape') close();
            else return;
            event.preventDefault();
          }}
          className="min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-secondary"
        />
        {keys && <Shortcut keys={keys} />}
      </div>
      <div id={listId} role="listbox" aria-label={t('reader.jump.results')}>
        {headings.length > 0 && (
          <div role="group" aria-label={t('reader.jump.headings')}>
            <p aria-hidden="true" className={title}>
              {t('reader.jump.headings')}
            </p>
            {headings.map((section, index) => (
              <div
                key={section.id}
                {...option(index)}
                style={{ paddingLeft: 8 + Math.min(section.level - 1, 4) * 12 }}
                className={classNames(
                  'flex min-h-6.5 items-center gap-3 rounded-control pr-2.5',
                  index === active ? 'bg-accent-soft font-semibold' : 'hover:bg-surface-hover',
                )}
              >
                <span className="flex-1 truncate">
                  {(section.isBeginning ? t('reader.beginning') : section.title) ||
                    t('reader.untitled')}
                </span>
                <span className="font-normal text-secondary">{section.from}</span>
              </div>
            ))}
          </div>
        )}
        {pages.length > 0 && (
          <div role="group" aria-label={t('reader.jump.pages')}>
            <p aria-hidden="true" className={title}>
              {t('reader.jump.pages')}
            </p>
            <div role="none" className="flex justify-between px-1.5 pb-1">
              {pages.map((page, index) => {
                const isActive = headings.length + index === active;
                return (
                  <div
                    key={page}
                    {...option(headings.length + index)}
                    aria-label={t('reader.pageNumber', { page })}
                    className="flex flex-col items-center gap-0.5"
                  >
                    <Thumbnail id={id} page={page} isCurrent={isActive} className="h-16 w-11.5" />
                    <span
                      className={classNames(
                        'text-caption',
                        isActive && 'font-semibold text-accent-base',
                      )}
                    >
                      {page}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
      <p role="status" className={classNames('px-1.5 text-secondary', count === 0 && 'pt-2')}>
        {count === 0 && t('reader.jump.nothing')}
      </p>
      {all.length === 0 && (
        <p className="px-1.5 text-small text-secondary">{t('reader.jump.noHeadings')}</p>
      )}
    </div>
  );
}

/**
 * Lists the headings around a page.
 *
 * @param {Section[]} all Every section.
 * @param {number} page The page.
 * @returns {Section[]} The one before the page's own and what follows.
 */
function nearHeadings(all, page) {
  const now = sectionAt(all, page);
  const at = now ? all.indexOf(now) : 0;
  return all.slice(Math.max(0, Math.min(at - 1, all.length - SHOWN))).slice(0, SHOWN);
}

/**
 * Finds the heading that Enter goes to before an arrow key is pressed.
 *
 * @param {Section[]} headings The headings in the box.
 * @param {boolean} isEmpty Whether nothing is typed.
 * @param {Section[]} all Every section.
 * @param {number} page The page on the screen.
 * @returns {number} Its place in the box.
 */
function headingIndex(headings, isEmpty, all, page) {
  const now = isEmpty ? sectionAt(all, page) : null;
  return Math.max(0, now ? headings.indexOf(now) : 0);
}

/**
 * Lists the pages around one.
 *
 * @param {number} page The page.
 * @param {number} pageCount Pages of the document.
 * @returns {number[]} Up to five pages.
 */
function nearPages(page, pageCount) {
  const first = Math.max(1, Math.min(page - 2, pageCount - SHOWN + 1));
  return Array.from({ length: Math.min(SHOWN, pageCount) }, (_, index) => first + index);
}
