/**
 * @file The Jobs panel (S23): what is running now, what waits for the person, and what is finished.
 * Long tasks are recognizing text and exporting.
 */
import { Ban, Check, CircleAlert, ScanText, Upload } from 'lucide-react';
import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LinkButton } from '../../components/common/Button.jsx';
import { Progress } from '../../components/common/Progress.jsx';
import { SidePanel } from '../../components/layout/SidePanel.jsx';
import { openFile } from '../../services/native/conversion.js';
import { logProblem } from '../../services/native/log.js';
import { addDocuments, showDocument, useDocumentsStore } from '../../stores/documents-store.js';
import { clearExports, isRunning, stopExport, useExportStore } from '../../stores/export-store.js';
import {
  cancelJob,
  clearFinished,
  countRead,
  isOpenJob,
  saveJob,
  useRecogniseStore,
} from '../../stores/recognise-store.js';
import { togglePanel } from '../../stores/window-store.js';
import { showInFolder, writeResult, writeStep, writeTitle } from '../convert/export-words.js';
import { writeAbout } from '../recognise/recognise-actions.js';

/**
 * @typedef {import('../../stores/recognise-store.js').Job} Job
 * @typedef {import('../../stores/export-store.js').ExportJob} ExportJob
 */

/** Takes everything that is over from the list. */
function clearAll() {
  clearFinished();
  clearExports();
}

/**
 * Draws the panel.
 *
 * @returns {import('react').JSX.Element} The panel.
 */
export function JobsPanel() {
  const { t } = useTranslation();
  const readings = useRecogniseStore((state) => state.jobs);
  const exports = useExportStore((state) => state.jobs);
  const rows = [
    ...readings.map((job) => ({
      key: `text ${job.id}`,
      startedAt: job.startedAt,
      isNow: isOpenJob(job),
      row: isOpenJob(job) ? <Current job={job} /> : <Finished job={job} />,
    })),
    ...exports.map((job) => ({
      key: `export ${job.id}`,
      startedAt: job.startedAt,
      isNow: isRunning(job),
      row: isRunning(job) ? <CurrentExport job={job} /> : <FinishedExport job={job} />,
    })),
  ].sort((a, b) => b.startedAt - a.startedAt);
  const now = rows.filter(({ isNow }) => isNow);
  const finished = rows.filter(({ isNow }) => !isNow);
  return (
    <SidePanel title={t('jobs.title')} onClose={() => togglePanel('jobs')}>
      {rows.length === 0 && (
        <>
          <p className="font-semibold">{t('jobs.empty')}</p>
          <p className="text-secondary">{t('jobs.emptyText')}</p>
        </>
      )}
      {now.length > 0 && (
        <section aria-label={t('jobs.now')} className="mb-5">
          <h3 className="mb-2 text-small font-semibold text-secondary">{t('jobs.now')}</h3>
          <ul>
            {now.map(({ key, row }) => (
              <Fragment key={key}>{row}</Fragment>
            ))}
          </ul>
        </section>
      )}
      {finished.length > 0 && (
        <section aria-label={t('jobs.finished')}>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-small font-semibold text-secondary">{t('jobs.finished')}</h3>
            <LinkButton onPress={clearAll}>{t('jobs.clear')}</LinkButton>
          </div>
          <ul>
            {finished.map(({ key, row }) => (
              <Fragment key={key}>{row}</Fragment>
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
function Finished({ job: { name, state, made, file, finishedAt } }) {
  const { t, i18n } = useTranslation();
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
        <p className="break-words">{made?.name ?? name}</p>
        <p className="text-small text-secondary">{t(`jobs.${when}`, { time })}</p>
        <Results id={made?.id ?? null} file={file} />
      </div>
    </li>
  );
}

/**
 * An export that runs.
 *
 * @param {object} props
 * @param {ExportJob} props.job The export.
 * @returns {import('react').JSX.Element} The row.
 */
function CurrentExport({ job }) {
  const { t } = useTranslation();
  const { id, kind, name, read, pages, count, folder } = job;
  return (
    <li className={ROW}>
      <Upload size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-accent-base" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{writeTitle(t, job)}</p>
        <p className="mb-1.5 break-words">{name}</p>
        {kind !== 'office' && (
          <>
            <Progress label={writeStep(t, job)} percent={Math.round((read / pages.length) * 100)} />
            <p className="mt-1.5 text-small break-words text-secondary">
              {t('convert.running.saved', { count, folder })}
            </p>
          </>
        )}
        <LinkButton onPress={() => stopExport(id)}>{t('convert.running.stop')}</LinkButton>
      </div>
    </li>
  );
}

/**
 * An export that is over.
 *
 * @param {object} props
 * @param {ExportJob} props.job The export.
 * @returns {import('react').JSX.Element} The row.
 */
function FinishedExport({ job }) {
  const { t, i18n } = useTranslation();
  const { state, opened, file, finishedAt, name } = job;
  const format = new Intl.DateTimeFormat(i18n.language, { hour: '2-digit', minute: '2-digit' });
  const time = format.format(finishedAt ?? 0);
  const { title, text } = writeResult(t, job);
  const [Icon, look, when] =
    state === 'failed'
      ? /** @type {const} */ ([CircleAlert, 'text-danger-base', 'failedAt'])
      : state === 'cancelled'
        ? /** @type {const} */ ([Ban, 'text-secondary', 'stoppedAt'])
        : /** @type {const} */ ([Check, 'text-success-base', 'finishedAt']);
  return (
    <li className={ROW}>
      <Icon size={18} aria-hidden="true" className={`mt-0.5 shrink-0 ${look}`} />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        <p className="break-words">{name}</p>
        <p className="text-small break-words text-secondary">{text}</p>
        <p className="text-small text-secondary">{t(`jobs.${when}`, { time })}</p>
        <Results id={opened?.id ?? null} file={file} />
      </div>
    </li>
  );
}

/**
 * What can be done with a new file.
 *
 * @param {object} props
 * @param {number | null} props.id Its number as a document, or null when it is none.
 * @param {number | null} props.file Its number as a new file, or null without one.
 * @returns {import('react').JSX.Element | null} The buttons.
 */
function Results({ id, file }) {
  const { t } = useTranslation();
  const [problem, setProblem] = useState(/** @type {string | null} */ (null));
  if (file === null) return null;
  const open = async () => {
    if (useDocumentsStore.getState().documents.some((document) => document.id === id)) {
      if (id !== null) showDocument(id);
      return;
    }
    // Its tab was closed. A file that is gone is named in the message at the top.
    try {
      addDocuments(await openFile(file));
    } catch (error) {
      setProblem(/** @type {{ code?: string }} */ (error).code ?? 'INTERNAL');
      void logProblem('open', error);
    }
  };
  return (
    <>
      <span className="flex flex-wrap gap-x-4">
        {id !== null && <LinkButton onPress={() => void open()}>{t('jobs.open')}</LinkButton>}
        <LinkButton onPress={() => void showInFolder({ file }).then(setProblem)}>
          {t('convert.result.show')}
        </LinkButton>
      </span>
      <span role="status" className="block text-small text-danger-base">
        {problem && t(`error.${problem}`)}
      </span>
    </>
  );
}
