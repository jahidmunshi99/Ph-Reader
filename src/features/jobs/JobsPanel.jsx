/**
 * @file The Jobs panel (S23): what is running now, what waits for the person, and what is finished.
 * Recognizing text is the only long task so far.
 */
import { Ban, Check, CircleAlert, ScanText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LinkButton } from '../../components/common/Button.jsx';
import { Progress } from '../../components/common/Progress.jsx';
import { SidePanel } from '../../components/layout/SidePanel.jsx';
import { showDocument, useDocumentsStore } from '../../stores/documents-store.js';
import {
  cancelJob,
  clearFinished,
  countRead,
  isOpenJob,
  saveJob,
  useRecogniseStore,
} from '../../stores/recognise-store.js';
import { togglePanel } from '../../stores/window-store.js';
import { writeAbout } from '../recognise/recognise-actions.js';

/** @typedef {import('../../stores/recognise-store.js').Job} Job */

/**
 * Draws the panel.
 *
 * @returns {import('react').JSX.Element} The panel.
 */
export function JobsPanel() {
  const { t } = useTranslation();
  const jobs = useRecogniseStore((state) => state.jobs);
  const now = jobs.filter(isOpenJob);
  const finished = jobs.filter((job) => !isOpenJob(job));
  return (
    <SidePanel title={t('jobs.title')} onClose={() => togglePanel('jobs')}>
      {jobs.length === 0 && (
        <>
          <p className="font-semibold">{t('jobs.empty')}</p>
          <p className="text-secondary">{t('jobs.emptyText')}</p>
        </>
      )}
      {now.length > 0 && (
        <section aria-label={t('jobs.now')} className="mb-5">
          <h3 className="mb-2 text-small font-semibold text-secondary">{t('jobs.now')}</h3>
          <ul>
            {now.map((job) => (
              <Current key={job.id} job={job} />
            ))}
          </ul>
        </section>
      )}
      {finished.length > 0 && (
        <section aria-label={t('jobs.finished')}>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-small font-semibold text-secondary">{t('jobs.finished')}</h3>
            <LinkButton onPress={clearFinished}>{t('jobs.clear')}</LinkButton>
          </div>
          <ul>
            {finished.map((job) => (
              <Finished key={job.id} job={job} />
            ))}
          </ul>
        </section>
      )}
    </SidePanel>
  );
}

const ROW = 'flex gap-3 border-b border-line-divider py-3 first:pt-0';

/**
 * A job that runs, or whose result is not saved yet.
 *
 * @param {object} props
 * @param {Job} props.job The job.
 * @returns {import('react').JSX.Element} The row.
 */
function Current({ job }) {
  const { t } = useTranslation();
  const { id, name, state, pages, problem } = job;
  const count = pages.length;
  const read = countRead(job);
  const done = pages.filter((page) => page.state === 'done').length;
  return (
    <li className={ROW}>
      <ScanText size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-accent-base" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">
          {state === 'running' ? t('jobs.recognising') : t('recognise.ready', { count: done })}
        </p>
        <p className="break-words">{name}</p>
        {state === 'running' && (
          <>
            <p className="mb-1.5 text-small text-secondary">{writeAbout(t, job)}</p>
            <Progress
              label={t('recognise.running', { page: Math.min(read + 1, count), count })}
              percent={Math.round((read / count) * 100)}
            />
            <LinkButton onPress={() => cancelJob(id)}>{t('recognise.cancel')}</LinkButton>
          </>
        )}
        {state === 'saving' && <p className="text-small text-secondary">{t('recognise.saving')}</p>}
        {state === 'ready' && (
          <>
            <p className="text-small text-secondary">
              {problem ? t(`error.${problem}`) : t('recognise.notSaved')}
            </p>
            <span className="flex gap-4">
              <LinkButton onPress={() => void saveJob(id)}>{t('recognise.save')}</LinkButton>
              <LinkButton onPress={() => cancelJob(id)}>{t('recognise.discard')}</LinkButton>
            </span>
          </>
        )}
      </div>
    </li>
  );
}

/**
 * A job that is over.
 *
 * @param {object} props
 * @param {Job} props.job The job.
 * @returns {import('react').JSX.Element} The row.
 */
function Finished({ job: { name, state, made, finishedAt } }) {
  const { t, i18n } = useTranslation();
  const isOpen = useDocumentsStore((store) => store.documents.some(({ id }) => id === made?.id));
  const format = new Intl.DateTimeFormat(i18n.language, { hour: '2-digit', minute: '2-digit' });
  const time = format.format(finishedAt ?? 0);
  const [Icon, look, title, when] =
    state === 'failed'
      ? /** @type {const} */ ([CircleAlert, 'text-danger-base', 'recognise.failed', 'failedAt'])
      : state === 'cancelled'
        ? /** @type {const} */ ([Ban, 'text-secondary', 'jobs.recognising', 'cancelled'])
        : /** @type {const} */ ([
            Check,
            'text-success-base',
            state === 'empty' ? 'recognise.nothing' : 'recognise.saved',
            'finishedAt',
          ]);
  return (
    <li className={ROW}>
      <Icon size={18} aria-hidden="true" className={`mt-0.5 shrink-0 ${look}`} />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{t(title)}</p>
        <p className="break-words">{made?.id ? made.name : name}</p>
        <p className="text-small text-secondary">{t(`jobs.${when}`, { time })}</p>
        {isOpen && made?.id && (
          <LinkButton onPress={() => made.id && showDocument(made.id)}>{t('jobs.open')}</LinkButton>
        )}
      </div>
    </li>
  );
}
