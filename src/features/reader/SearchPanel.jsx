/**
 * @file The search panel (S11): the field, how to compare, and what was found by page.
 */
import { Files, MessageSquare, ScanText, TextSelect } from 'lucide-react';
import { memo, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useCommandView } from '../../app/commands/use-command.js';
import { Button } from '../../components/common/Button.jsx';
import { FilterChip, IconToggle } from '../../components/common/Choice.jsx';
import { SearchField } from '../../components/common/Field.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { SidePanel } from '../../components/layout/SidePanel.jsx';
import { writePageRanges } from '../../services/pdf/page-ranges.js';
import { isOnPage } from '../../services/pdf/text-search.js';
import { useDocumentsStore } from '../../stores/documents-store.js';
import {
  changeSearch,
  moveToMatch,
  search,
  searchedDocuments,
  showMatch,
  useSearchStore,
} from '../../stores/search-store.js';
import { togglePanel, useWindowStore } from '../../stores/window-store.js';
import { classNames } from '../../utils/class-names.js';
import { askToRecognise } from '../recognise/recognise-actions.js';
import { markMatches } from '../protect/redact-actions.js';
import { withViewer } from './reader-actions.js';

/** @typedef {import('../../services/pdf/text-search.js').Match} Match */

/** Matches that are listed. All are marked on the pages and counted. */
const LISTED = 1000;

/**
 * Draws the panel.
 *
 * @returns {import('react').JSX.Element} The panel.
 */
export function SearchPanel() {
  const { t } = useTranslation();
  const view = useCommandView();
  const field = useRef(/** @type {HTMLInputElement | null} */ (null));
  const {
    query,
    isExact,
    isWholeWord,
    isInComments,
    isEverywhere,
    found,
    isSearching,
    current,
    asked,
  } = useSearchStore();
  const documents = useDocumentsStore((state) => state.documents);
  const activeId = useDocumentsStore((state) => state.activeId);
  const ready = documents.filter(({ state }) => state === 'ready').length;

  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, [asked]);
  // Another document may not have been searched yet, and changed pages are searched again.
  const revisions = documents.reduce((sum, { revision }) => sum + revision, 0);
  useEffect(() => void search(), [activeId, ready, revisions]);

  const close = () => {
    togglePanel('search');
    withViewer((viewer) => viewer.focus());
  };

  const searched = searchedDocuments().flatMap((id) => {
    const document = documents.find((item) => item.id === id);
    const result = found[id];
    return document && result ? [{ document, ...result }] : [];
  });
  const count = searched.reduce((sum, { matches }) => sum + matches.length, 0);
  const pages = searched.reduce(
    (sum, { matches }) => sum + new Set(matches.map(({ page }) => page)).size,
    0,
  );
  const groups = limit(searched);
  const position = positionOf(current, searched);
  const withoutText = searched.reduce((sum, item) => sum + item.withoutText.length, 0);
  // One document at a time can be recognized: the one on the screen.
  const scans = (activeId !== null && found[activeId]?.withoutText) || [];
  const isDone = query.trim() !== '' && !isSearching;

  // In Protect the matches of the document on the screen can be marked for redaction.
  const isProtect = useWindowStore((state) => state.workspace === 'protect');
  const active = documents.find(({ id }) => id === activeId);
  const own =
    (isProtect && activeId !== null && found[activeId]?.matches.filter(isOnPage).length) || 0;
  const marking = isDone && own > 0 && active?.mayEdit && (
    <Button icon={TextSelect} onPress={() => void markMatches()}>
      {t('redact.markFound', { count: own })}
    </Button>
  );

  const onKeyDownCapture = (/** @type {import('react').KeyboardEvent} */ event) => {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    close();
  };

  return (
    <SidePanel
      title={t('reader.search.title')}
      onClose={close}
      isOverPage
      top={
        <div className="flex flex-col gap-2.5" onKeyDownCapture={onKeyDownCapture}>
          <div
            className="flex items-center gap-2"
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.target !== field.current) return;
              event.preventDefault();
              moveToMatch(event.shiftKey ? -1 : 1);
            }}
          >
            <div className="min-w-0 flex-1">
              <SearchField
                label={t('reader.search.label')}
                placeholder={t('reader.search.label')}
                value={query}
                onChange={(query) => changeSearch({ query })}
                inputRef={field}
              />
            </div>
            <IconToggle
              name={t('reader.search.everywhere', { count: documents.length })}
              detail={t('reader.search.everywhereText')}
              icon={Files}
              isOn={isEverywhere}
              onChange={(isEverywhere) => changeSearch({ isEverywhere })}
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            <FilterChip
              label={t('reader.search.exactSign')}
              name={t('reader.search.exact')}
              isOn={isExact}
              onChange={(isExact) => changeSearch({ isExact })}
            />
            <FilterChip
              label={t('reader.search.wholeWord')}
              isOn={isWholeWord}
              onChange={(isWholeWord) => changeSearch({ isWholeWord })}
            />
            <FilterChip
              label={t('reader.search.comments')}
              name={t('reader.search.commentsToo')}
              isOn={isInComments}
              onChange={(isInComments) => changeSearch({ isInComments })}
            />
          </div>
          <div className="flex min-h-5 justify-between gap-3">
            <p role="status" className="font-semibold">
              {isDone && count === 0 && t('reader.search.nothing')}
              {isDone &&
                count > 0 &&
                t('reader.search.found', {
                  matches: t('reader.search.matches', { count }),
                  pages: t('reader.search.pages', { count: pages }),
                })}
            </p>
            {isSearching && (
              <p className="appear-late text-secondary">{t('reader.search.running')}</p>
            )}
            {!isSearching && position > 0 && (
              <p className="text-secondary">{t('reader.search.position', { position, count })}</p>
            )}
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-2.5" onKeyDownCapture={onKeyDownCapture}>
        {marking}
        {isDone && withoutText > 0 && (
          <>
            <Notice
              tone="warning"
              title={t('reader.search.withoutText', { count: withoutText })}
              text={
                isEverywhere
                  ? t('reader.search.maybeScans')
                  : t('reader.search.maybeScansOn', {
                      pages: writePageRanges(searched[0]?.withoutText ?? []),
                    })
              }
            />
            {scans.length > 0 && (
              <Button
                icon={ScanText}
                unavailableReason={view('recogniseText').reason}
                onPress={() => askToRecognise(scans)}
              >
                {t('reader.search.recognise', { count: scans.length })}
              </Button>
            )}
          </>
        )}
        {groups.map(({ document, matches }) => (
          <section key={document.id} aria-label={document.name}>
            {isEverywhere && matches.length > 0 && (
              <h3 className="border-b border-line-divider pt-1 pb-1 font-bold break-words">
                {document.name}
              </h3>
            )}
            <Results
              id={document.id}
              matches={matches}
              isInside={isEverywhere}
              current={current?.id === document.id ? current.index : null}
            />
          </section>
        ))}
        {count > LISTED && (
          <p className="text-secondary">{t('reader.search.more', { count: count - LISTED })}</p>
        )}
      </div>
    </SidePanel>
  );
}

/** @typedef {{ document: import('../../stores/documents-store.js').OpenDocument, matches: Match[] }} Group */

/**
 * Takes the matches that are listed.
 *
 * @param {Group[]} groups All matches by document.
 * @returns {Group[]} The first ones of all.
 */
function limit(groups) {
  let left = LISTED;
  return groups.map(({ document, matches }) => {
    // The same list when nothing is cut, so that it is not drawn again.
    const listed = matches.length <= left ? matches : matches.slice(0, left);
    left -= listed.length;
    return { document, matches: listed };
  });
}

/**
 * Counts the matches up to the current one.
 *
 * @param {import('../../stores/search-store.js').Place | null} current The current match.
 * @param {Group[]} groups All matches by document.
 * @returns {number} Its place among all, from 1, or 0 without one.
 */
function positionOf(current, groups) {
  const at = groups.findIndex(({ document }) => document.id === current?.id);
  if (!current || at === -1) return 0;
  return groups.slice(0, at).reduce((sum, { matches }) => sum + matches.length, current.index + 1);
}

/**
 * The matches of a document. Drawn again only when they change, because there can be many.
 */
const Results = memo(
  /**
   * @param {object} props
   * @param {number} props.id The document.
   * @param {Match[]} props.matches The matches.
   * @param {number | null} props.current Which one is current.
   * @param {boolean} props.isInside Whether the name of the document stands above.
   * @returns {import('react').JSX.Element} The list.
   */
  function Results({ id, matches, current, isInside }) {
    const Title = isInside ? 'h4' : 'h3';
    const { t } = useTranslation();
    const list = useRef(/** @type {HTMLDivElement | null} */ (null));
    useEffect(() => {
      if (current === null) return;
      list.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
    }, [current]);
    const byPage = Map.groupBy(
      matches.map((match, index) => ({ match, index })),
      ({ match }) => match.page,
    );
    return (
      <div ref={list}>
        {[...byPage].map(([page, items]) => (
          <div key={page}>
            <Title className="pt-2 pb-1 text-small font-semibold text-secondary">
              {t('reader.pageNumber', { page })}
            </Title>
            <ul>
              {items.map(({ match, index }) => (
                <li key={index}>
                  <button
                    type="button"
                    aria-current={index === current || undefined}
                    onClick={() => showMatch({ id, index })}
                    className={classNames(
                      'block min-h-9 w-full scroll-my-2 rounded-control border-2 px-2 py-1.5 text-left break-words outline-2 outline-offset-1 outline-transparent focus-visible:outline-accent-base',
                      index === current
                        ? 'border-accent-base bg-accent-soft'
                        : 'border-transparent hover:bg-surface-hover',
                    )}
                  >
                    {match.mark && (
                      <>
                        <MessageSquare
                          size={14}
                          aria-hidden="true"
                          className="mr-1.5 inline align-text-bottom text-secondary"
                        />
                        <span className="sr-only">{t('reader.search.inComment')} </span>
                      </>
                    )}
                    {match.before}
                    <mark className="rounded-key bg-page-highlight px-0.5 font-semibold text-on-highlight">
                      {match.words}
                    </mark>
                    {match.after}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    );
  },
);
