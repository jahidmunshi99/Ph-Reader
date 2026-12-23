/**
 * @file The Open-source licences window (S22): everything that ships with the app, with the full
 * text of its licences. The texts are loaded when the window opens.
 */
import { List } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ListBox, ListBoxItem } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { SearchField } from '../../components/common/Field.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { saveAttachment } from '../../services/native/documents.js';
import { logProblem } from '../../services/native/log.js';
import { showDialog } from '../../stores/window-store.js';
import { textOf, toText } from './licence-text.js';

/**
 * @typedef {import('./licence-text.js').Licences} Licences
 * @typedef {import('./licence-text.js').LicenceEntry} LicenceEntry
 */

/** What a person can do with the texts, and how it ended. */
/** @typedef {'copied' | 'saved' | 'copyFailed' | 'saveFailed'} Result */

const keyOf = (/** @type {LicenceEntry} */ { id, version }) => `${id} ${version}`;

/**
 * Draws the window.
 *
 * @returns {import('react').JSX.Element} The window.
 */
export function LicencesDialog() {
  const { t } = useTranslation();
  const [licences, setLicences] = useState(/** @type {Licences | null} */ (null));
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState(/** @type {string | null} */ (null));
  const [result, setResult] = useState(/** @type {Result | null} */ (null));
  useEffect(() => {
    import('../../assets/licences.json').then(
      (file) => setLicences(file.default),
      (error) => void logProblem('licences', error),
    );
  }, []);

  // Version for most, what it is for where that is more useful.
  const detail = (/** @type {LicenceEntry} */ { id, version }) =>
    t(`licences.use.${id}`, { defaultValue: version });
  const words = query.trim().toLowerCase();
  const found = (licences?.components ?? []).filter((entry) =>
    `${entry.name} ${entry.licence} ${detail(entry)}`.toLowerCase().includes(words),
  );
  const entry = found.find((item) => keyOf(item) === chosen) ?? found[0];
  const text = entry && licences ? textOf(entry, licences.texts) : '';

  const finish = async (
    /** @type {() => Promise<unknown>} */ work,
    /** @type {Result} */ done,
    /** @type {Result} */ failed,
  ) => {
    setResult(null);
    try {
      if ((await work()) !== false) setResult(done);
    } catch (error) {
      setResult(failed);
      void logProblem('licences', error);
    }
  };
  const copy = () => finish(() => navigator.clipboard.writeText(text), 'copied', 'copyFailed');
  const save = () =>
    finish(
      async () =>
        licences &&
        (await saveAttachment(t('licences.fileName'), new TextEncoder().encode(toText(licences)))),
      'saved',
      'saveFailed',
    );
  const close = () => showDialog(null);
  const hasFailed = result === 'copyFailed' || result === 'saveFailed';

  return (
    <Dialog
      isOpen
      onClose={close}
      title={t('licences.title')}
      icon={List}
      width="large"
      actions={
        <>
          <p className="mr-auto self-center text-secondary">{t('licences.own')}</p>
          <Button onPress={save}>{t('licences.save')}</Button>
          <Button look="primary" onPress={close}>
            {t('control.close')}
          </Button>
        </>
      }
    >
      <div className="flex h-110 max-h-[calc(100dvh-12rem)] gap-5">
        <div className="flex w-68 shrink-0 flex-col gap-2.5">
          <SearchField
            label={t('licences.search')}
            placeholder={t('licences.search')}
            value={query}
            onChange={setQuery}
          />
          <ListBox
            aria-label={t('licences.title')}
            items={found.map((item) => ({ ...item, id: keyOf(item), entry: item }))}
            dependencies={[t]}
            selectionMode="single"
            disallowEmptySelection
            selectedKeys={entry ? [keyOf(entry)] : []}
            onSelectionChange={(keys) => {
              setChosen(keys === 'all' ? null : String([...keys][0]));
              setResult(null);
            }}
            renderEmptyState={() =>
              licences && <p className="px-2.5 text-secondary">{t('licences.nothing')}</p>
            }
            className="min-h-0 flex-1 overflow-y-auto p-0.5 outline-none"
          >
            {({ id, entry: item }) => (
              <ListBoxItem
                id={id}
                textValue={item.name}
                className="grid cursor-default grid-cols-[1fr_auto] gap-x-2 rounded-control px-2.5 py-1 outline-2 -outline-offset-1 outline-transparent data-focus-visible:outline-accent-base data-hovered:bg-surface-hover data-selected:bg-accent-soft"
              >
                <span className="min-w-0 font-semibold break-words">{item.name}</span>
                <span className="max-w-24 truncate text-small text-secondary">{item.licence}</span>
                <span className="text-small text-secondary">{detail(item)}</span>
              </ListBoxItem>
            )}
          </ListBox>
        </div>
        {entry && (
          <section
            aria-label={entry.name}
            className="flex min-w-0 flex-1 flex-col gap-3 border-l border-line-divider pl-5"
          >
            <div className="flex items-start gap-4">
              <div className="min-w-0 flex-1">
                <h3 className="font-bold">{entry.name}</h3>
                <p className="text-secondary">
                  {[entry.licence, entry.version].filter(Boolean).join(' · ')}
                </p>
                <p className="text-small break-all text-secondary select-text">{entry.source}</p>
              </div>
              <Button onPress={copy}>{t('licences.copy')}</Button>
            </div>
            <div role="status" className={hasFailed ? undefined : 'text-secondary'}>
              {hasFailed && (
                <Notice
                  tone="danger"
                  title={t(`licences.${result}`)}
                  text={t('licences.tryAgain')}
                />
              )}
              {result && !hasFailed && t(`licences.${result}`)}
            </div>
            <pre
              key={keyOf(entry)}
              tabIndex={0}
              aria-label={t('licences.text', { name: entry.name })}
              role="region"
              className="min-h-0 flex-1 overflow-y-auto rounded-control border border-line-divider bg-surface-panel px-4 py-3 font-sans whitespace-pre-wrap break-words select-text focus-ring"
            >
              {text}
            </pre>
          </section>
        )}
      </div>
    </Dialog>
  );
}
