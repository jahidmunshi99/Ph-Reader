/**
 * @file The Settings tab (S20): the sections on the left, all settings on one page, and a search
 * over them. Changes save by themselves.
 */
import { Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Button } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { useCommandView } from '../../app/commands/use-command.js';
import { SearchField } from '../../components/common/Field.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { Shortcut } from '../../components/common/Shortcut.jsx';
import { useWindowStore } from '../../stores/window-store.js';
import { classNames } from '../../utils/class-names.js';
import { UpdateHistory, UpdateStatus } from '../updates/UpdateSettings.jsx';
import { SECTIONS } from './sections.js';
import { useSettingRows } from './use-setting-rows.jsx';

/** @typedef {import('./sections.js').SectionId} SectionId */

/** How far below the top edge a heading still counts as the section being read, in pixels. */
const READING_LINE = 80;

/**
 * Draws the Settings page.
 *
 * @returns {import('react').JSX.Element} The page.
 */
export function SettingsScreen() {
  const { t } = useTranslation();
  const rows = useSettingRows();
  const target = useWindowStore((state) => state.settingsTarget);
  const findKeys = useCommandView()('find').keys;
  const [query, setQuery] = useState('');
  const [current, setCurrent] = useState(/** @type {SectionId} */ ('general'));
  const page = useRef(/** @type {HTMLDivElement | null} */ (null));
  const search = useRef(/** @type {HTMLInputElement | null} */ (null));

  const wanted = query.trim().toLowerCase();
  const found = rows.filter(({ name, text }) =>
    `${name} ${text ?? ''}`.toLowerCase().includes(wanted),
  );
  const sections = SECTIONS.filter(
    ({ id }) => !wanted || found.some(({ section }) => section === id),
  );

  const goTo = (/** @type {SectionId} */ id) => {
    // The section may only be drawn again after the search is cleared.
    requestAnimationFrame(() => {
      flushSync(() => setQuery(''));
      const heading = page.current?.querySelector(`#settings-${id}`);
      if (!(heading instanceof HTMLElement)) return;
      heading.scrollIntoView({ block: 'start' });
      heading.focus({ preventScroll: true });
      setCurrent(id);
    });
  };

  useEffect(() => {
    if (target === 'search') search.current?.focus();
    else if (target) goTo(target);
    // Used once, so that opening the tab again does not jump.
    if (target) useWindowStore.setState({ settingsTarget: null });
  }, [target]);

  const followScroll = () => {
    const top = page.current?.getBoundingClientRect().top ?? 0;
    const above = SECTIONS.filter(({ id }) => {
      const heading = page.current?.querySelector(`#settings-${id}`);
      return heading && heading.getBoundingClientRect().top <= top + READING_LINE;
    });
    setCurrent(above.at(-1)?.id ?? 'general');
  };

  return (
    <div className="flex h-full bg-surface-raised">
      <nav
        aria-label={t('settings.sections')}
        className="flex w-58 shrink-0 flex-col overflow-y-auto border-r border-line-divider px-3 pt-5 pb-4"
      >
        <h1 className="mb-3.5 px-3 text-title-l font-bold">{t('settings.title')}</h1>
        {SECTIONS.map(({ id, icon: Icon }) => {
          const isCurrent = !wanted && id === current;
          return (
            <Button
              key={id}
              aria-current={isCurrent || undefined}
              onPress={() => goTo(id)}
              className={classNames(
                'focus-ring relative mb-1 flex min-h-9 shrink-0 items-center gap-2.5 rounded-control px-3.5 text-left outline-offset-[-2px]',
                isCurrent
                  ? 'bg-accent-soft font-semibold text-primary'
                  : 'data-hovered:bg-surface-hover',
              )}
            >
              {isCurrent && (
                <span className="absolute inset-y-1.5 left-0 w-0.75 rounded-full bg-accent-base" />
              )}
              <Icon size={16} aria-hidden="true" />
              {t(`settings.section.${id}`)}
            </Button>
          );
        })}
        <p className="mt-auto flex items-center shrink-0 gap-1.5 px-2.5 pt-4 text-small whitespace-nowrap text-secondary">
          <Check size={14} aria-hidden="true" className="text-success-base" />
          {t('settings.savesItself')}
        </p>
      </nav>
      <div
        ref={page}
        onScroll={followScroll}
        className="relative min-w-0 flex-1 overflow-y-auto px-8"
      >
        <div className="mx-auto max-w-180 py-5">
          <SearchField
            label={t('settings.search')}
            placeholder={t('settings.search')}
            value={query}
            onChange={setQuery}
            inputRef={search}
          >
            {findKeys && <Shortcut keys={findKeys} />}
          </SearchField>
          <p role="status" className={wanted ? 'mt-4 font-semibold' : 'sr-only'}>
            {wanted && t('settings.found', { count: found.length, query: query.trim() })}
          </p>
          {sections.map(({ id }) => (
            <Section
              key={id}
              id={id}
              isResult={Boolean(wanted)}
              rows={found.filter(({ section }) => section === id)}
            />
          ))}
          {/* Room to scroll the last sections to the top, so that the list on the left is right. */}
          {!wanted && <div className="h-80" />}
        </div>
      </div>
    </div>
  );
}

/**
 * One section with its rows, or the note that it has none yet.
 *
 * @param {object} props
 * @param {SectionId} props.id Which section.
 * @param {boolean} props.isResult Whether it is drawn as a search result.
 * @param {import('./use-setting-rows.jsx').SettingRow[]} props.rows Its rows.
 * @returns {import('react').JSX.Element} The section.
 */
function Section({ id, isResult, rows }) {
  const { t } = useTranslation();
  return (
    <section aria-labelledby={`settings-${id}`} className="mt-6">
      <h2
        id={`settings-${id}`}
        tabIndex={-1}
        className={classNames(
          'scroll-mt-5 font-bold outline-none',
          isResult ? 'text-body text-accent-base' : 'text-title-m',
        )}
      >
        {t(`settings.section.${id}`)}
      </h2>
      {id === 'privacy' && !isResult && (
        <div className="mt-2.5">
          <Notice
            tone="success"
            title={t('settings.staysHere')}
            text={t('settings.staysHereText')}
          />
        </div>
      )}
      {id === 'updates' && !isResult && <UpdateStatus />}
      {rows.length === 0 && <p className="mt-1 text-secondary">{t('settings.notBuilt')}</p>}
      {rows.map(({ id: rowId, name, text, control, isWide }) => (
        <div
          key={rowId}
          className={classNames(
            'flex border-b border-line-divider py-2.5',
            isWide ? 'flex-col gap-2' : 'items-center gap-6',
          )}
        >
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{name}</p>
            {text && (
              <p id={`${rowId}-text`} className="text-small text-secondary">
                {text}
              </p>
            )}
          </div>
          {control}
        </div>
      ))}
      {id === 'updates' && !isResult && <UpdateHistory />}
    </section>
  );
}
