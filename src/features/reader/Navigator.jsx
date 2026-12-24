/**
 * @file The navigator (S05): a tree of the headings with small pages inside, and a filter.
 */
import { ChevronDown, ChevronRight, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IconButton } from '../../components/common/Button.jsx';
import { SearchField } from '../../components/common/Field.jsx';
import { sectionAt } from '../../services/pdf/outline.js';
import { toggleLeftPanel } from '../../stores/window-store.js';
import { classNames } from '../../utils/class-names.js';
import { filterRows, listRows } from './navigator-rows.js';
import { goToSection, withViewer } from './reader-actions.js';
import { Thumbnail } from './Thumbnail.jsx';

/**
 * @typedef {import('../../services/pdf/outline.js').Section} Section
 * @typedef {import('./navigator-rows.js').Row} Row
 */

/** The window is too narrow for a panel beside the pages; the same as `--breakpoint-compact`. */
const NARROW = '(width < 70rem)';

/**
 * Draws the navigator.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The document.
 * @param {Section[] | null} props.sections The main sections, or null while they are read.
 * @param {Section[]} props.all Every section in reading order.
 * @returns {import('react').JSX.Element} The panel on the left.
 */
export function Navigator({ document, sections, all }) {
  const { t } = useTranslation();
  const { id, pageCount, view } = document;
  const [query, setQuery] = useState('');
  const isFiltered = query.trim() !== '';
  return (
    <aside
      data-region
      aria-label={t('reader.navigator.title')}
      className="flex w-75 shrink-0 flex-col border-r border-line-divider bg-surface-panel max-compact:absolute max-compact:inset-y-0 max-compact:left-11 compact:w-64 max-compact:z-20 max-compact:shadow-popover"
    >
      <header className="flex items-center gap-2 pt-1.5 pr-2 pl-3.5">
        <h2 className="flex-1 text-body font-bold">{t('reader.navigator.title')}</h2>
        <span className="text-small text-secondary">
          {t('reader.navigator.pages', { count: pageCount })}
        </span>
        <IconButton
          name={t('control.close')}
          icon={X}
          onPress={() => toggleLeftPanel('navigator')}
        />
      </header>
      <div className="px-3 pt-1 pb-2.5">
        <SearchField
          label={t('reader.navigator.filter')}
          placeholder={t('reader.navigator.filter')}
          value={query}
          onChange={setQuery}
        />
      </div>
      {sections ? (
        <Tree
          key={isFiltered ? 'filtered' : 'all'}
          id={id}
          sections={sections}
          all={all}
          pageCount={pageCount}
          page={view.page}
          query={isFiltered ? query : ''}
        />
      ) : (
        <p className="appear-late flex-1 px-3.5 text-secondary">{t('reader.navigator.loading')}</p>
      )}
      <p className="border-t border-line-divider px-3.5 py-2.5 text-caption text-secondary">
        {t('reader.navigator.hint')}
      </p>
    </aside>
  );
}

/**
 * The tree. One row is reached with Tab; the arrow keys move from there.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {Section[]} props.sections The main sections.
 * @param {Section[]} props.all Every section.
 * @param {number} props.pageCount Pages of the document.
 * @param {number} props.page The page on the screen.
 * @param {string} props.query What to look for, or nothing to list all.
 * @returns {import('react').JSX.Element} The tree.
 */
function Tree({ id, sections, all, pageCount, page, query }) {
  const { t } = useTranslation();
  const tree = useRef(/** @type {HTMLDivElement | null} */ (null));
  const current = useMemo(() => sectionAt(all, page), [all, page]);
  // Begins with the place on the screen opened. Later only the person opens and closes.
  const [open, setOpen] = useState(() => new Set(pathTo(current, all)));
  const [chosenKey, setChosenKey] = useState(/** @type {string | null} */ (null));
  const rows = useMemo(
    () => (query ? filterRows(all, pageCount, query) : listRows(sections, pageCount, open)),
    [all, sections, pageCount, open, query],
  );

  // The page on the screen, or the innermost heading around it that can be seen.
  const path = pathTo(current, all);
  const currentHeading = rows.findLast(({ key, section }) => section && path.includes(key))?.key;
  const currentPage = rows.find(
    (row) => !row.section && row.page === page && (!row.parent || row.parent === currentHeading),
  )?.key;
  const currentKey = currentPage ?? currentHeading;
  const stop = [chosenKey, currentKey].find((key) => rows.some((row) => row.key === key));
  const tabStop = stop ?? rows[0]?.key;

  useEffect(() => {
    const isUsed = tree.current?.contains(window.document.activeElement);
    if (!isUsed && currentKey)
      rowElement(tree.current, currentKey)?.scrollIntoView({ block: 'nearest' });
  }, [currentKey]);

  const move = (/** @type {string | null | undefined} */ key) => {
    if (!key) return;
    setChosenKey(key);
    rowElement(tree.current, key)?.focus();
  };
  const setIsOpen = (/** @type {string} */ key, /** @type {boolean} */ isOpen) =>
    setOpen((before) => {
      const after = new Set(before);
      if (isOpen) after.add(key);
      else after.delete(key);
      return after;
    });
  const go = (/** @type {Row} */ row) => {
    setChosenKey(row.key);
    if (row.section) goToSection(row.section);
    else if (row.page) withViewer((viewer) => viewer.showPage(row.page ?? 1));
    if (row.page && window.matchMedia(NARROW).matches) {
      toggleLeftPanel('navigator');
      withViewer((viewer) => viewer.focus());
    }
  };

  const onKeyDown = (/** @type {import('react').KeyboardEvent} */ event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const at = rows.findIndex(({ key }) => key === tabStop);
    const row = rows[at];
    if (!row) return;
    /** @type {Record<string, () => void>} */
    const actions = {
      ArrowDown: () => move(rows[at + 1]?.key),
      ArrowUp: () => move(rows[at - 1]?.key),
      Home: () => move(rows[0]?.key),
      End: () => move(rows.at(-1)?.key),
      ArrowRight: () => {
        if (row.isOpen) move(rows[at + 1]?.key);
        else if (row.hasInside) setIsOpen(row.key, true);
      },
      ArrowLeft: () => {
        if (row.isOpen) setIsOpen(row.key, false);
        else move(row.parent);
      },
      Enter: () => go(row),
      ' ': () => go(row),
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  };

  if (rows.length === 0) {
    return (
      <p role="status" className="flex-1 px-3.5 break-words text-secondary">
        {t('reader.navigator.nothing', { query })}
      </p>
    );
  }
  return (
    <>
      {query && (
        <p role="status" className="px-3.5 pb-1.5 text-small text-secondary">
          {t('reader.navigator.found', { count: rows.length })}
        </p>
      )}
      <div
        ref={tree}
        role="tree"
        aria-label={t('reader.navigator.tree')}
        onKeyDown={onKeyDown}
        className="min-h-0 flex-1 overflow-y-auto px-1 pb-3"
      >
        {groupPages(rows).map((group) =>
          Array.isArray(group) ? (
            <div
              key={`pages ${group[0]?.key}`}
              role="none"
              className="flex flex-wrap gap-x-3.5 gap-y-2 pt-1 pb-2.5"
              style={{ paddingLeft: 12 + ((group[0]?.level ?? 1) - 1) * 16 }}
            >
              {group.map((row) => (
                <PageRow
                  key={row.key}
                  id={id}
                  row={row}
                  isTabStop={row.key === tabStop}
                  isCurrent={row.key === currentPage}
                  onGo={() => go(row)}
                />
              ))}
            </div>
          ) : (
            <HeadingRow
              key={group.key}
              row={group}
              isTabStop={group.key === tabStop}
              isCurrent={group.key === currentHeading}
              onGo={() => go(group)}
              onToggle={() => setIsOpen(group.key, !group.isOpen)}
            />
          ),
        )}
      </div>
    </>
  );
}

/**
 * Finds the element of a row.
 *
 * @param {HTMLElement | null} tree The tree.
 * @param {string} key The row.
 * @returns {HTMLElement | null | undefined} The element.
 */
const rowElement = (tree, key) =>
  /** @type {HTMLElement | null | undefined} */ (
    tree?.querySelector(`[data-key="${CSS.escape(key)}"]`)
  );

/**
 * Lists a section and the ones around it.
 *
 * @param {Section | null} section The section.
 * @param {Section[]} all Every section.
 * @returns {string[]} Their ids, from the outermost.
 */
function pathTo(section, all) {
  /** @type {string[]} */
  const path = [];
  for (let here = section; here;) {
    path.unshift(here.id);
    const { parent } = here;
    here = all.find(({ id }) => id === parent) ?? null;
  }
  return path;
}

/**
 * Puts pages that follow each other together, so that they stand side by side.
 *
 * @param {Row[]} rows The rows.
 * @returns {(Row | Row[])[]} Headings, and lists of pages.
 */
function groupPages(rows) {
  /** @type {(Row | Row[])[]} */
  const groups = [];
  for (const row of rows) {
    const last = groups.at(-1);
    if (row.section) groups.push(row);
    else if (Array.isArray(last)) last.push(row);
    else groups.push([row]);
  }
  return groups;
}

/**
 * What every row tells assistive technology.
 *
 * @param {Row} row The row.
 * @param {boolean} isTabStop Whether Tab reaches it.
 * @param {boolean} isCurrent Whether it is the place on the screen.
 * @returns {import('react').HTMLAttributes<HTMLElement>} Its attributes.
 */
const treeItem = (row, isTabStop, isCurrent) => ({
  role: 'treeitem',
  tabIndex: isTabStop ? 0 : -1,
  'aria-level': row.level,
  'aria-posinset': row.position,
  'aria-setsize': row.count,
  'aria-expanded': row.hasInside ? row.isOpen : undefined,
  'aria-selected': isCurrent,
  .../** @type {{}} */ ({ 'data-key': row.key }),
});

/**
 * A heading with its pages in numbers.
 *
 * @param {object} props
 * @param {Row} props.row The row.
 * @param {boolean} props.isTabStop Whether Tab reaches it.
 * @param {boolean} props.isCurrent Whether the page on the screen belongs to it.
 * @param {() => void} props.onGo Goes there.
 * @param {() => void} props.onToggle Opens or closes it.
 * @returns {import('react').JSX.Element} The row.
 */
function HeadingRow({ row, isTabStop, isCurrent, onGo, onToggle }) {
  const { t } = useTranslation();
  const { section, level, hasInside, isOpen } = row;
  const Sign = isOpen ? ChevronDown : ChevronRight;
  const title = section?.isBeginning ? t('reader.beginning') : section?.title;
  const range = section?.from === section?.to ? 'one' : 'more';
  return (
    <div
      {...treeItem(row, isTabStop, isCurrent)}
      onClick={onGo}
      style={{ paddingLeft: 4 + (level - 1) * 16 }}
      className={classNames(
        'flex min-h-7 items-center gap-1 rounded-control border-l-3 pr-2.5 outline-2 -outline-offset-2 outline-transparent focus-visible:outline-accent-base',
        isCurrent
          ? 'border-accent-base bg-accent-soft'
          : 'border-transparent hover:bg-surface-hover',
        level === 1 && 'font-semibold',
      )}
    >
      {/* The arrow keys do the same, so this is only for the mouse. */}
      <span
        aria-hidden="true"
        onClick={(event) => {
          if (!hasInside) return;
          event.stopPropagation();
          onToggle();
        }}
        className="grid size-6 shrink-0 place-content-center text-secondary"
      >
        {hasInside && <Sign size={14} />}
      </span>
      <span className="min-w-0 flex-1 py-1 break-words">{title || t('reader.untitled')}</span>
      {section?.from && (
        <span className="shrink-0 text-caption font-normal text-secondary">
          {t(`reader.range.${range}`, { from: section.from, to: section.to })}
        </span>
      )}
    </div>
  );
}

/**
 * A small page with its number.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {Row} props.row The row.
 * @param {boolean} props.isTabStop Whether Tab reaches it.
 * @param {boolean} props.isCurrent Whether it is the page on the screen.
 * @param {() => void} props.onGo Goes there.
 * @returns {import('react').JSX.Element} The row.
 */
function PageRow({ id, row, isTabStop, isCurrent, onGo }) {
  const { t } = useTranslation();
  const page = row.page ?? 1;
  return (
    <div
      {...treeItem(row, isTabStop, isCurrent)}
      aria-label={t('reader.pageNumber', { page })}
      onClick={onGo}
      className="flex flex-col items-center gap-1 rounded-key outline-2 outline-offset-3 outline-transparent focus-visible:outline-accent-base"
    >
      <Thumbnail id={id} page={page} isCurrent={isCurrent} className="h-18.5 w-14" />
      <span className={classNames('text-caption', isCurrent && 'font-semibold text-accent-base')}>
        {page}
      </span>
    </div>
  );
}
