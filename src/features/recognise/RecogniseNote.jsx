/**
 * @file The message over the pages while text is recognized, and with what came of it (S12).
 */
import { CircleAlert, CircleCheck, Info, ScanText, X } from 'lucide-react';
import { ProgressBar } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { Button, IconButton, LinkButton } from '../../components/common/Button.jsx';
import {
  cancelJob,
  countRead,
  jobOf,
  saveJob,
  useRecogniseStore,
} from '../../stores/recognise-store.js';
import { classNames } from '../../utils/class-names.js';
import { writeAbout } from './recognise-actions.js';

/** @typedef {import('../../stores/recognise-store.js').Job} Job */

/**
 * Draws the message of the last job of a document.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @returns {import('react').JSX.Element} The place of the message, often empty.
 */
export function RecogniseNote({ id }) {
  const job = useRecogniseStore((state) => jobOf(state, id));
  const closedNote = useRecogniseStore((state) => state.closedNote);
  const isShown = job && (closedNote !== job.id || job.state === 'ready');
  return (
    <div className="pointer-events-none absolute right-4 bottom-4 z-10 w-85 max-w-[calc(100%-2rem)] max-compact:right-auto max-compact:left-4">
      {isShown && (
        <div className="pointer-events-auto rounded-notification border border-line-divider bg-surface-raised p-3.5 shadow-popover">
          {job.state === 'running' ? <Running job={job} /> : <Over job={job} />}
        </div>
      )}
    </div>
  );
}

/**
 * How far a job is.
 *
 * @param {object} props
 * @param {Job} props.job The job.
 * @returns {import('react').JSX.Element} The message.
 */
function Running({ job }) {
  const { t } = useTranslation();
  const count = job.pages.length;
  const read = countRead(job);
  const words = t('recognise.running', { page: Math.min(read + 1, count), count });
  const percent = Math.round((read / count) * 100);
  return (
    <div className="flex gap-3">
      <ScanText size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-accent-base" />
      <div className="min-w-0 flex-1">
        <ProgressBar value={percent} aria-label={words}>
          <p className="font-semibold">{words}</p>
          <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-surface-hover outline outline-line-control">
            <span className="block h-full bg-accent-base" style={{ width: `${percent}%` }} />
          </span>
        </ProgressBar>
        <p className="mt-2 text-small text-secondary">{writeAbout(t, job)}</p>
        <div className="mt-1 flex justify-end">
          <LinkButton onPress={() => cancelJob(job.id)}>{t('recognise.cancel')}</LinkButton>
        </div>
      </div>
    </div>
  );
}

/**
 * What came of a job. It is spoken, because the person may be doing something else.
 *
 * @param {object} props
 * @param {Job} props.job The job.
 * @returns {import('react').JSX.Element} The message.
 */
function Over({ job }) {
  const { t } = useTranslation();
  const { id, state, problem, pages, made } = job;
  const unread = pages.filter((page) => page.state === 'failed').length;
  const done = pages.filter((page) => page.state === 'done').length;
  const isBad = state === 'failed' || problem !== null;
  const Icon = isBad ? CircleAlert : state === 'empty' ? Info : CircleCheck;
  const title = {
    saved: t('recognise.saved'),
    empty: t('recognise.nothing'),
    failed: t('recognise.failed'),
    saving: t('recognise.saving'),
    ready: t('recognise.ready', { count: done }),
    running: '',
    cancelled: '',
  }[state];
  const text = {
    saved: made?.id === null ? t('recognise.savedText') : (made?.name ?? ''),
    empty: t('recognise.nothingText'),
    failed: t('recognise.failedText'),
    saving: '',
    ready: problem ? t(`error.${problem}`) : t('recognise.notSaved'),
    running: '',
    cancelled: '',
  }[state];
  const isWaiting = state === 'ready';
  return (
    <div className="flex gap-3">
      <Icon
        size={18}
        aria-hidden="true"
        className={classNames(
          'mt-0.5 shrink-0',
          isBad ? 'text-danger-base' : state === 'empty' ? 'text-info-base' : 'text-success-base',
        )}
      />
      <div className="min-w-0 flex-1">
        <div role={isBad ? 'alert' : 'status'}>
          <p className="font-semibold">{title}</p>
          {text && <p className="text-small break-words text-secondary">{text}</p>}
          {unread > 0 && state !== 'failed' && (
            <p className="text-small text-secondary">
              {t('recognise.problems', { count: unread })}
            </p>
          )}
        </div>
        {isWaiting && (
          <div className="mt-2.5 flex justify-end gap-2">
            <Button size="toolbar" onPress={() => cancelJob(id)}>
              {t('recognise.discard')}
            </Button>
            <Button size="toolbar" look="primary" onPress={() => void saveJob(id)}>
              {t('recognise.save')}
            </Button>
          </div>
        )}
      </div>
      {!isWaiting && state !== 'saving' && (
        <IconButton
          name={t('control.close')}
          icon={X}
          onPress={() => useRecogniseStore.setState({ closedNote: id })}
        />
      )}
    </div>
  );
}
