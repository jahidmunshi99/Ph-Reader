/**
 * @file The list of all fields of a form with how far each one is (S13).
 */
import { Check, Circle, CircleDot, Funnel, TriangleAlert } from 'lucide-react';
import { Button as AriaButton, Label, ProgressBar } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { ToolMenu } from '../../components/common/ToolButton.jsx';
import { labelsOf, statusOf, valueOf } from '../../services/forms/fields.js';
import { hasXfaForm } from '../../services/pdf/extras.js';
import { startEdits, useEditsStore } from '../../stores/edits-store.js';
import { useFormStore, useIsForms } from '../../stores/form-store.js';
import { saveCopy } from '../../stores/saving.js';
import { useWindowStore } from '../../stores/window-store.js';
import { classNames } from '../../utils/class-names.js';
import { useLoaded } from '../reader/use-loaded.js';
import { goToField, placedFields, useFieldValues } from './form-actions.js';
import { useFieldName } from './use-field-name.js';

/** @typedef {import('./form-actions.js').PlacedField} PlacedField */

const FILTERS = /** @type {const} */ (['all', 'empty', 'missing']);

/**
 * Tells if the list is shown beside the pages. There is only one right panel at a time.
 *
 * @returns {boolean} True while a form is filled in, unless the person has closed it.
 */
export function useIsFieldListShown() {
  const isForms = useIsForms();
  const panel = useWindowStore((state) => state.panel);
  const isListOpen = useFormStore((state) => state.isListOpen);
  return isForms && isListOpen && panel === null;
}

/**
 * Draws the list.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The document.
 * @returns {import('react').JSX.Element} The panel.
 */
export function FieldsPanel({ document: { id, mayFill } }) {
  const { t } = useTranslation();
  const isRead = useFormStore((state) => state.fields[id] !== undefined);
  const filter = useFormStore((state) => state.filter);
  const isChecked = useFormStore((state) => state.checkedId === id);
  const state = useEditsStore((edits) => edits[id]?.state);
  const problem = useEditsStore((edits) => edits[id]?.problem);
  // Draws again when the pages change.
  useEditsStore((edits) => edits[id]?.now.order);
  const hasXfa = useLoaded(id, hasXfaForm, false);
  const values = useFieldValues(id);

  const placed = placedFields(id);
  const statusIn = (/** @type {PlacedField} */ { field }) => statusOf(field, values);
  const shown = placed.filter((item) => {
    if (filter === 'missing') return statusIn(item) === 'missing';
    return filter === 'all' || statusIn(item) !== 'filled';
  });
  const toFill = placed.filter(({ field }) => field.type !== 'signature');
  const filled = toFill.filter((item) => statusIn(item) === 'filled').length;
  const missing = toFill.filter((item) => statusIn(item) === 'missing').length;
  const progress = t('forms.progress', { filled, count: toFill.length });
  return (
    <aside
      data-region
      aria-label={t('forms.list')}
      className="flex w-66 shrink-0 flex-col border-l border-line-divider bg-surface-panel compact:w-75"
    >
      <header className="flex min-h-11 items-center gap-2 border-b border-line-divider px-3">
        <h2 className="text-title-s font-bold">{t('forms.list')}</h2>
        <span
          aria-label={t('forms.count', { count: placed.length })}
          role="img"
          className="min-w-5 rounded-full border border-line-divider px-1.5 text-center text-small"
        >
          {placed.length}
        </span>
        {placed.length > 0 && (
          <span className="ml-auto">
            <ToolMenu
              name={t('forms.show', { filter: t(`forms.filter.${filter}`) })}
              icon={Funnel}
              isOn={filter !== 'all'}
              reason={undefined}
              options={FILTERS.map((item) => ({ id: item, label: t(`forms.filter.${item}`) }))}
              onChoose={(next) => {
                const chosen = FILTERS.find((item) => item === next);
                if (chosen) useFormStore.setState({ filter: chosen });
              }}
            />
          </span>
        )}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {isRead && placed.length === 0 && (
          <div>
            <p className="font-semibold">{t(hasXfa ? 'forms.xfa' : 'forms.empty')}</p>
            <p className="text-secondary">{t(hasXfa ? 'forms.xfaText' : 'forms.emptyText')}</p>
          </div>
        )}
        {placed.length > 0 && !mayFill && (
          <Notice tone="warning" title={t('forms.forbidden')} text={t('forms.forbiddenText')} />
        )}
        {placed.length > 0 && mayFill && state === 'failed' && (
          <div className="flex flex-col items-start gap-2">
            <Notice
              tone="danger"
              title={t('forms.failed')}
              text={t(`error.${problem ?? 'INTERNAL'}`)}
            />
            <Button onPress={() => void startEdits(id)}>{t('review.again')}</Button>
          </div>
        )}
        <div role="alert">
          {isChecked && missing > 0 && (
            <div className="mb-3 flex flex-col items-start gap-2">
              <Notice
                tone="danger"
                title={t('forms.missing', { count: missing })}
                text={t('forms.missingText')}
              />
              <Button onPress={() => void saveCopy(id)}>{t('forms.saveDraft')}</Button>
            </div>
          )}
        </div>
        {placed.length > 0 && shown.length === 0 && (
          <p className="text-secondary">{t('forms.nothingLeft')}</p>
        )}
        {[...Map.groupBy(shown, ({ position }) => position)].map(([position, onPage]) => (
          <section key={position} aria-label={t('redact.page', { page: position })}>
            <h3 className="pt-1 pb-1 text-small font-semibold text-secondary">
              {t('redact.page', { page: position })}
            </h3>
            <ul>
              {onPage.map((item) => (
                <Row
                  key={item.field.key}
                  placed={item}
                  value={valueOf(item.field, values)}
                  status={statusIn(item)}
                  isMistake={isChecked}
                  isReachable={mayFill && state === 'ready'}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>
      {placed.length > 0 && (
        <div className="flex flex-col gap-3 border-t border-line-divider p-3">
          {placed.some(({ field }) => field.hasScript) && (
            <Notice tone="info" title={t('forms.scripts')} text={t('forms.scriptsText')} />
          )}
          <ProgressBar
            value={toFill.length > 0 ? (filled / toFill.length) * 100 : 100}
            valueLabel={progress}
            className="flex flex-col gap-1.5"
          >
            <Label className="text-small">
              {missing > 0 ? `${progress} · ${t('forms.left', { count: missing })}` : progress}
            </Label>
            <span className="h-1.5 overflow-hidden rounded-full bg-surface-hover">
              <span
                className="block h-full bg-accent-base"
                style={{ width: `${toFill.length > 0 ? (filled / toFill.length) * 100 : 100}%` }}
              />
            </span>
          </ProgressBar>
        </div>
      )}
    </aside>
  );
}

/**
 * One field.
 *
 * @param {object} props
 * @param {PlacedField} props.placed The field.
 * @param {readonly string[]} props.value What it holds.
 * @param {'filled' | 'missing' | 'optional'} props.status How far it is.
 * @param {boolean} props.isMistake Whether an empty required field is shown as a mistake.
 * @param {boolean} props.isReachable Whether it can be filled in.
 * @returns {import('react').JSX.Element} The row.
 */
function Row({ placed, value, status, isMistake, isReachable }) {
  const { t } = useTranslation();
  const { field } = placed;
  const isCurrent = useFormStore((state) => state.current === field.key);
  const name = useFieldName()(placed);
  const isWrong = isMistake && status === 'missing';
  const [Sign, color] = {
    filled: /** @type {const} */ ([Check, 'text-success-base']),
    missing: isWrong
      ? /** @type {const} */ ([TriangleAlert, 'text-danger-base'])
      : /** @type {const} */ ([CircleDot, 'text-warning-base']),
    optional: /** @type {const} */ ([Circle, 'text-secondary']),
  }[status];

  let words = t(`forms.status.${status}`);
  if (field.type === 'signature') words = t('forms.signatureText');
  else if (status === 'filled' && field.isPassword) words = t('forms.hidden');
  else if (status === 'filled' && field.type === 'check') words = t('forms.checked');
  else if (status === 'filled') words = labelsOf(field, value).join(', ');
  return (
    <li>
      <AriaButton
        aria-current={isCurrent || undefined}
        isDisabled={!isReachable}
        onPress={() => goToField(placed)}
        className={classNames(
          'focus-ring flex w-full items-center gap-2.5 rounded-control px-1.5 py-1.25 text-left',
          isCurrent ? 'bg-accent-soft' : isReachable && 'hover:bg-surface-hover',
        )}
      >
        <Sign size={16} aria-hidden="true" className={classNames('shrink-0', color)} />
        <span className="min-w-0">
          <span className={classNames('block truncate', isCurrent && 'font-semibold')} title={name}>
            {name}
            {field.isRequired && <span aria-hidden="true">{' *'}</span>}
          </span>
          <span
            className={classNames(
              'block truncate text-small',
              isWrong ? 'text-danger-base' : 'text-secondary',
            )}
          >
            {words}
          </span>
        </span>
      </AriaButton>
    </li>
  );
}
