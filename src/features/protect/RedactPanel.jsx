/**
 * @file The list of places marked for redaction, and what else is removed (S15).
 */
import { X } from 'lucide-react';
import { Button as AriaButton } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { IconButton, LinkButton } from '../../components/common/Button.jsx';
import { Checkbox } from '../../components/common/Choice.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { useEditsStore } from '../../stores/edits-store.js';
import { marksOf, removeMarks, useRedactStore } from '../../stores/redact-store.js';
import { useSignaturesStore } from '../../stores/signatures-store.js';
import { useWindowStore } from '../../stores/window-store.js';
import { classNames } from '../../utils/class-names.js';
import { withViewer } from '../reader/reader-actions.js';
import { marksInPlace } from './redact-actions.js';

const ALSO = /** @type {const} */ (['comments', 'metadata', 'hidden']);

/**
 * Tells if the list is shown beside the pages. There is only one right panel at a time.
 *
 * @returns {boolean} True in Protect, unless the person has closed it.
 */
export function useIsRedactListShown() {
  const isProtect = useWindowStore((state) => state.workspace === 'protect');
  const panel = useWindowStore((state) => state.panel);
  const isListOpen = useRedactStore((state) => state.isListOpen);
  const isSignatures = useSignaturesStore((state) => state.isOpen);
  return isProtect && isListOpen && !isSignatures && panel === null;
}

/**
 * Draws the list.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The document.
 * @returns {import('react').JSX.Element} The panel.
 */
export function RedactPanel({ document: { id, mayEdit } }) {
  const { t } = useTranslation();
  // Draws again when the marks or the pages change.
  useRedactStore((state) => marksOf(state, id));
  useEditsStore((state) => state[id]?.now.order);
  const selectedId = useRedactStore((state) => state.selectedId);
  const also = useRedactStore((state) => state.also);
  const marks = marksInPlace(id);
  const areas = marks.filter(({ text }) => text === null);
  return (
    <aside
      data-region
      aria-label={t('redact.list')}
      className="flex w-66 shrink-0 flex-col border-l border-line-divider bg-surface-panel compact:w-75"
    >
      <header className="flex min-h-11 items-center gap-2 border-b border-line-divider px-3">
        <h2 className="text-title-s font-bold">{t('redact.list')}</h2>
        <span
          role="status"
          aria-label={t('redact.count', { count: marks.length })}
          className="min-w-5 rounded-full border border-line-divider px-1.5 text-center text-small"
        >
          {marks.length}
        </span>
        {marks.length > 0 && (
          <span className="ml-auto">
            <LinkButton onPress={() => removeMarks(id)}>{t('redact.removeAll')}</LinkButton>
          </span>
        )}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {!mayEdit && (
          <Notice tone="warning" title={t('edit.forbidden')} text={t('redact.forbiddenText')} />
        )}
        {mayEdit && marks.length === 0 && (
          <div>
            <p className="font-semibold">{t('redact.empty')}</p>
            <p className="text-secondary">{t('redact.emptyText')}</p>
          </div>
        )}
        {[...Map.groupBy(marks, ({ position }) => position)].map(([position, onPage]) => (
          <section key={position} aria-label={t('redact.page', { page: position })}>
            <h3 className="pt-1 pb-1 text-small font-semibold text-secondary">
              {t('redact.page', { page: position })}
            </h3>
            <ul>
              {onPage.map((mark) => {
                const words = mark.text ?? t('redact.area', { number: areas.indexOf(mark) + 1 });
                return (
                  <li
                    key={mark.id}
                    className={classNames(
                      'flex items-center gap-1 rounded-control pr-1',
                      mark.id === selectedId ? 'bg-accent-soft' : 'hover:bg-surface-hover',
                    )}
                  >
                    <AriaButton
                      aria-current={mark.id === selectedId || undefined}
                      onPress={() => {
                        useRedactStore.setState({ selectedId: mark.id });
                        const [rect] = mark.rects;
                        if (rect)
                          withViewer((viewer) => viewer.showMark({ page: mark.page, rect }));
                      }}
                      className="focus-ring flex min-w-0 flex-1 items-center gap-2.5 rounded-control px-1.5 py-1.5 text-left"
                    >
                      <span aria-hidden="true" className="redact-sign size-4 shrink-0" />
                      <span className="min-w-0">
                        <span
                          className={classNames(
                            'block truncate',
                            mark.id === selectedId && 'font-semibold',
                          )}
                        >
                          {words}
                        </span>
                        <span className="block text-small text-secondary">
                          {t(mark.text === null ? 'redact.kindArea' : 'redact.kindText')}
                        </span>
                      </span>
                    </AriaButton>
                    <IconButton
                      name={t('redact.unmark', { words })}
                      icon={X}
                      size="small"
                      onPress={() => removeMarks(id, mark.id)}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {mayEdit && (
          <fieldset className="mt-3 flex flex-col gap-1.5">
            <legend className="mb-1 text-small font-semibold text-secondary">
              {t('redact.also')}
            </legend>
            {ALSO.map((key) => (
              <Checkbox
                key={key}
                isChecked={also[key]}
                onChange={(isOn) =>
                  useRedactStore.setState((state) => ({ also: { ...state.also, [key]: isOn } }))
                }
              >
                {t(`redact.alsoRemove.${key}`)}
              </Checkbox>
            ))}
          </fieldset>
        )}
      </div>
      <div className="p-3">
        <Notice tone="info" title={t('redact.noBox')} text={t('redact.noBoxText')} />
      </div>
    </aside>
  );
}
