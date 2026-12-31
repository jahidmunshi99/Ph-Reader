/**
 * @file The pages of the document in Organize (S09): choosing several, and moving them with the mouse
 * or the keyboard.
 */
import { Ellipsis } from 'lucide-react';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Button as AriaButton, Menu, MenuItem, MenuTrigger, Popover } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { Tooltip } from '../../components/common/Tooltip.jsx';
import { writePageRanges } from '../../services/pdf/page-ranges.js';
import { useEditsStore } from '../../stores/edits-store.js';
import { choosePages, NOTHING_CHOSEN, useOrganizeStore } from '../../stores/organize-store.js';
import { classNames } from '../../utils/class-names.js';
import { withViewer } from '../reader/reader-actions.js';
import { Thumbnail } from '../reader/Thumbnail.jsx';
import { dropPages } from './organize-actions.js';
import { PageMenu } from './PageMenu.jsx';
import { usePagesInUse } from './use-pages-in-use.js';

/** Pixels from the edge of the list where dragging scrolls it. */
const EDGE = 48;
/** Pixels that it scrolls each time. */
const SCROLL = 14;

/** Ways to choose many pages at once. */
const CHOICES = /** @type {const} */ ({
  all: () => true,
  odd: (/** @type {number} */ position) => position % 2 === 1,
  even: (/** @type {number} */ position) => position % 2 === 0,
  none: () => false,
});

/**
 * Draws the pages.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document A ready document.
 * @returns {import('react').JSX.Element} The panel on the left.
 */
export function PagesPane({ document }) {
  const { t } = useTranslation();
  const { id, view, mayOrganize } = document;
  const { order, positions, isChosen } = usePagesInUse(document);
  const { anchor, active } = useOrganizeStore((state) => state.chosen[id]) ?? NOTHING_CHOSEN;
  const list = useRef(/** @type {HTMLDivElement | null} */ (null));
  const chosen = new Set(isChosen ? positions : []);
  const shown = Math.min(view.page, order.length);
  const activeAt = order.findIndex(({ page }) => page === active) + 1 || shown;

  const find = (/** @type {number} */ position) =>
    list.current?.querySelector(`[data-position="${position}"]`);
  useEffect(() => {
    // Follows the pages while the person is reading, but never pulls the list away from them.
    if (list.current?.contains(window.document.activeElement)) return;
    list.current?.querySelector(`[data-position="${shown}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [shown]);

  const pageAt = (/** @type {number} */ position) => order[position - 1]?.page ?? 0;
  const goTo = (/** @type {number} */ position) => {
    withViewer((viewer) => viewer.showPage(position));
  };
  const chooseOne = (/** @type {number} */ position) => {
    const page = pageAt(position);
    choosePages(id, { pages: [page], anchor: page, active: page });
    goTo(position);
  };
  const toggle = (/** @type {number} */ position) => {
    const page = pageAt(position);
    const before = [...chosen].map(pageAt);
    const pages = chosen.has(position) ? before.filter((item) => item !== page) : [...before, page];
    choosePages(id, { pages, anchor: page, active: page });
  };
  const chooseRange = (/** @type {number} */ position) => {
    const from = order.findIndex(({ page }) => page === anchor) + 1 || activeAt;
    const [first, last] = [Math.min(from, position), Math.max(from, position)];
    choosePages(id, {
      pages: order.slice(first - 1, last).map(({ page }) => page),
      anchor: pageAt(from),
      active: pageAt(position),
    });
  };
  const chooseMany = (/** @type {keyof typeof CHOICES} */ choice) => {
    const pages = order.flatMap(({ page }, index) => (CHOICES[choice](index + 1) ? [page] : []));
    choosePages(id, { pages });
  };

  const [menu, setMenu] = useState(/** @type {{ x: number, y: number } | null} */ (null));
  const openMenu = (/** @type {import('react').MouseEvent} */ event) => {
    event.preventDefault();
    const option = event.target instanceof Element && event.target.closest('[data-position]');
    if (!(option instanceof HTMLElement)) return;
    const position = Number(option.dataset.position);
    option.focus({ preventScroll: true });
    if (!chosen.has(position)) chooseOne(position);
    setMenu({ x: event.clientX, y: event.clientY });
  };
  const openMenuWithKeys = () => {
    const option = find(activeAt);
    if (!option) return;
    if (!chosen.has(activeAt)) chooseOne(activeAt);
    option.scrollIntoView({ block: 'nearest' });
    const { left, top, width, height } = option.getBoundingClientRect();
    setMenu({ x: left + width / 2, y: top + height / 2 });
  };

  const { target, ...drag } = useDragging({
    list,
    isOff: !mayOrganize,
    onStart: (position) => {
      if (!chosen.has(position)) chooseOne(position);
    },
    onDrop: (index) => void dropPages(index),
    onClick: (position, event) => {
      if (event.shiftKey) chooseRange(position);
      else if (event.ctrlKey || event.metaKey) toggle(position);
      else chooseOne(position);
    },
  });

  const onKeyDown = (/** @type {import('react').KeyboardEvent} */ event) => {
    const isCtrl = event.ctrlKey || event.metaKey;
    const { key } = event;
    /** @type {(() => void) | undefined} */
    let action;
    const next = {
      ArrowDown: activeAt + 1,
      ArrowUp: activeAt - 1,
      PageDown: activeAt + 5,
      PageUp: activeAt - 5,
      Home: 1,
      End: order.length,
    }[key];
    if (key === 'ContextMenu' || (key === 'F10' && event.shiftKey)) {
      action = openMenuWithKeys;
    } else if (event.altKey) {
      if (key === 'ArrowUp') action = () => runCommand('movePagesUp');
      if (key === 'ArrowDown') action = () => runCommand('movePagesDown');
    } else if (next !== undefined) {
      const to = Math.min(order.length, Math.max(1, next));
      action = () => {
        if (event.shiftKey) chooseRange(to);
        else if (isCtrl) choosePages(id, { active: pageAt(to) });
        else chooseOne(to);
        const element = find(to);
        if (element instanceof HTMLElement) element.focus();
      };
    } else if (key === ' ') {
      action = () => (isCtrl ? toggle(activeAt) : chooseOne(activeAt));
    } else if (key === 'Enter') {
      action = () => goTo(activeAt);
    } else if (key === 'Escape') {
      action = () => chooseMany('none');
    } else if (key === 'Delete' || key === 'Backspace') {
      action = () => runCommand('deletePages');
    } else if (isCtrl && !event.shiftKey && key.toLowerCase() === 'a') {
      action = () => chooseMany('all');
    }
    if (!action) return;
    event.preventDefault();
    action();
  };

  // The element with the focus goes when its page is removed; the next one takes over.
  const hadFocus = useRef(false);
  useEffect(() => {
    if (!hadFocus.current || list.current?.contains(window.document.activeElement)) return;
    if (window.document.activeElement !== window.document.body) return;
    const element = list.current?.querySelector('[tabindex="0"]');
    if (element instanceof HTMLElement) element.focus();
  }, [order]);

  const added = useEditsStore((state) => state[id]?.added);
  const places = useMemo(() => new Map(order.map(({ page }, index) => [page, index + 1])), [order]);
  const sourceOf = (/** @type {number} */ page) => {
    const made = added?.[page - document.filePages - 1];
    return made?.type === 'copy' ? places.get(made.page) : undefined;
  };

  return (
    <aside
      data-region
      aria-label={t('organize.pages')}
      onContextMenu={openMenu}
      className="flex w-45 shrink-0 flex-col border-r border-line-divider bg-surface-panel compact:w-55"
    >
      <header className="flex items-start gap-2 pt-3 pr-2 pl-3.5">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-body font-bold">
            {t('organize.pages')}
            <span className="rounded-full border border-line-divider bg-surface-hover px-2 text-small font-normal text-secondary">
              {order.length}
            </span>
          </h2>
          <p
            className={classNames(
              'line-clamp-2 min-h-5 text-small',
              isChosen ? 'font-semibold text-accent-base' : 'text-secondary',
            )}
          >
            {isChosen
              ? t('organize.chosen', {
                  count: positions.length,
                  pages: writePageRanges(positions),
                })
              : t('organize.noneChosen', { page: shown })}
          </p>
        </div>
        <MenuTrigger>
          <Tooltip text={t('organize.choose')}>
            <AriaButton
              aria-label={t('organize.choose')}
              className="focus-ring state-overlay grid size-7 place-content-center rounded-control"
            >
              <Ellipsis size={16} aria-hidden="true" />
            </AriaButton>
          </Tooltip>
          <Popover
            offset={4}
            placement="bottom end"
            className="min-w-44 rounded-notification border border-line-divider bg-surface-raised p-1 shadow-popover"
          >
            <Menu
              className="outline-none"
              onAction={(key) => chooseMany(/** @type {keyof typeof CHOICES} */ (key))}
            >
              {Object.keys(CHOICES).map((choice) => (
                <MenuItem
                  key={choice}
                  id={choice}
                  className="flex min-h-7.5 items-center rounded-control px-3 text-primary outline-none data-focused:bg-accent-soft"
                >
                  {t(`organize.choice.${choice}`)}
                </MenuItem>
              ))}
            </Menu>
          </Popover>
        </MenuTrigger>
      </header>
      <div
        ref={list}
        role="listbox"
        aria-multiselectable="true"
        aria-label={t('organize.pages')}
        aria-describedby="organize-hint"
        onKeyDown={onKeyDown}
        onFocus={() => {
          hadFocus.current = true;
        }}
        onBlur={(event) => {
          // Without a next element the page with the focus was removed.
          if (event.relatedTarget) hadFocus.current = false;
        }}
        {...drag}
        className="relative min-h-0 flex-1 overflow-y-auto pt-1.5 pb-3 select-none"
      >
        {order.map(({ page }, index) => (
          <PageOption
            key={page}
            id={id}
            position={index + 1}
            count={order.length}
            isChosen={chosen.has(index + 1)}
            isTabStop={index + 1 === activeAt}
            isShown={index + 1 === shown}
            source={sourceOf(page)}
            line={target === index ? 'above' : target === index + 1 ? 'below' : null}
          />
        ))}
      </div>
      <PageMenu place={menu} positions={positions} onClose={() => setMenu(null)} />
      <p
        id="organize-hint"
        className="border-t border-line-divider px-3.5 py-2.5 text-caption text-secondary"
      >
        {t('organize.hint')}
      </p>
    </aside>
  );
}

/**
 * A small page.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {number} props.position Where it is, from 1.
 * @param {number} props.count All pages.
 * @param {boolean} props.isChosen Whether it is chosen.
 * @param {boolean} props.isTabStop Whether Tab reaches it.
 * @param {boolean} props.isShown Whether it is the page on the screen.
 * @param {number} [props.source] Where the page is that it is a copy of.
 * @param {'above' | 'below' | null} props.line Where pages that are dragged would come.
 * @returns {import('react').JSX.Element} The page.
 */
const PageOption = memo(
  /** @type {(props: any) => import('react').JSX.Element} */
  function PageOption({ id, position, count, isChosen, isTabStop, isShown, source, line }) {
    const { t } = useTranslation();
    return (
      <div
        role="option"
        aria-selected={isChosen}
        aria-current={isShown ? 'page' : undefined}
        aria-posinset={position}
        aria-setsize={count}
        data-position={position}
        tabIndex={isTabStop ? 0 : -1}
        className={classNames(
          'relative mx-auto flex w-28 flex-col items-center gap-1 rounded-control pt-1.5 pb-1 outline-2 -outline-offset-1 outline-transparent focus-visible:outline-accent-base',
          isChosen ? 'bg-accent-soft' : 'hover:bg-surface-hover',
        )}
      >
        {line && (
          <span
            aria-hidden="true"
            className={classNames(
              'absolute inset-x-0 h-0.75 rounded-full bg-accent-base',
              line === 'above' ? '-top-0.5' : '-bottom-0.5',
            )}
          />
        )}
        <Thumbnail
          id={id}
          page={position}
          isCurrent={isChosen}
          width={192}
          isSnug
          className="h-34 w-24"
        />
        <span className="flex items-baseline gap-1.5 text-small">
          <span className="sr-only">{t('reader.pageNumber', { page: position })}</span>
          <span
            aria-hidden="true"
            className={classNames(
              (isChosen || isShown) && 'font-semibold text-accent-base',
              isShown && 'underline underline-offset-4',
            )}
          >
            {position}
          </span>
          {source && (
            <span className="text-secondary">{t('organize.copyOf', { page: source })}</span>
          )}
        </span>
      </div>
    );
  },
);

/**
 * Lets the mouse move pages. Dragging of the web view itself does not work in the app on Windows, where
 * Tauri uses it for files.
 *
 * @param {object} options
 * @param {import('react').RefObject<HTMLElement | null>} options.list The scrolling list.
 * @param {boolean} options.isOff Whether pages cannot be moved.
 * @param {(position: number) => void} options.onStart Called with the page that is dragged.
 * @param {(index: number) => void} options.onDrop Called with the place, from 0.
 * @param {(position: number, event: import('react').PointerEvent) => void} options.onClick Called when
 *   nothing was dragged.
 * @returns {import('react').HTMLAttributes<HTMLElement> & { target: number | null }} Handlers for the
 *   list, and the place where the pages would come now.
 */
function useDragging({ list, isOff, onStart, onDrop, onClick }) {
  const from = useRef(
    /** @type {{ x: number, y: number, position: number, isMoving: boolean } | null} */ (null),
  );
  const pointer = useRef(0);
  const [target, setTarget] = useState(/** @type {number | null} */ (null));

  /**
   * Finds the place that is nearest to the pointer.
   *
   * @returns {number} The place, from 0.
   */
  const aim = () => {
    const options = [...(list.current?.querySelectorAll('[data-position]') ?? [])];
    const index = options.findIndex((option) => {
      const { top, height } = option.getBoundingClientRect();
      return pointer.current < top + height / 2;
    });
    return index === -1 ? options.length : index;
  };
  const isDragging = target !== null;
  useEffect(() => {
    if (!isDragging) return undefined;
    const stop = new AbortController();
    window.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape') return;
        event.stopPropagation();
        from.current = null;
        setTarget(null);
      },
      { signal: stop.signal, capture: true },
    );
    const timer = setInterval(() => {
      const box = list.current?.getBoundingClientRect();
      if (!box) return;
      const isAbove = pointer.current < box.top + EDGE;
      const isBelow = pointer.current > box.bottom - EDGE;
      if (isAbove || isBelow) list.current?.scrollBy({ top: isAbove ? -SCROLL : SCROLL });
    }, 30);
    return () => {
      stop.abort();
      clearInterval(timer);
    };
  }, [isDragging, list]);

  return {
    target,
    onPointerDown: (event) => {
      const option = event.target instanceof Element && event.target.closest('[data-position]');
      if (event.button !== 0 || !(option instanceof HTMLElement)) return;
      const position = Number(option.dataset.position);
      from.current = { x: event.clientX, y: event.clientY, position, isMoving: false };
      option.focus({ preventScroll: true });
    },
    onPointerMove: (event) => {
      const start = from.current;
      if (!start || isOff || event.pointerType === 'touch') return;
      pointer.current = event.clientY;
      if (!start.isMoving) {
        if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < 5) return;
        start.isMoving = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        onStart(start.position);
      }
      setTarget(aim());
    },
    onPointerUp: (event) => {
      const start = from.current;
      from.current = null;
      setTarget(null);
      if (!start) return;
      if (!start.isMoving) return onClick(start.position, event);
      // The drawn target can still be the one before the last move.
      pointer.current = event.clientY;
      onDrop(aim());
    },
    onPointerCancel: () => {
      from.current = null;
      setTarget(null);
    },
  };
}
