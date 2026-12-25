/**
 * @file Shows how far an export is, and what came of it (S18). It can go on in the background.
 */
import { CircleAlert, CircleCheck, FileInput, FolderOpen, Image, Images, Info } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { Progress } from '../../components/common/Progress.jsx';
import { closeExport, isRunning, stopExport, useExportStore } from '../../stores/export-store.js';
import { showInFolder, writeResult, writeStep, writeTitle } from './export-words.js';

const ICONS = { pages: Image, pictures: Images, office: FileInput };

/**
 * Draws the dialog for the export that is shown.
 *
 * @returns {import('react').JSX.Element | null} The dialog.
 */
export function ProgressDialog() {
  const job = useExportStore(({ jobs, shownId }) => jobs.find(({ id }) => id === shownId));
  if (!job) return null;
  return isRunning(job) ? <Running job={job} /> : <Result job={job} />;
}

/**
 * An export that runs.
 *
 * @param {object} props
 * @param {import('../../stores/export-store.js').ExportJob} props.job The export.
 * @returns {import('react').JSX.Element} The dialog.
 */
function Running({ job }) {
  const { t } = useTranslation();
  const { id, kind, name, pages, read, count, folder } = job;
  return (
    <Dialog
      isOpen
      onClose={closeExport}
      title={writeTitle(t, job)}
      icon={ICONS[kind]}
      actions={
        <>
          <Button onPress={() => stopExport(id)}>{t('convert.running.stop')}</Button>
          <Button look="primary" autoFocus onPress={closeExport}>
            {t('convert.running.background')}
          </Button>
        </>
      }
    >
      {kind === 'office' ? (
        <>
          <p className="font-semibold break-words">{name}</p>
          <p className="mt-2 text-secondary">{t('convert.running.officeText')}</p>
        </>
      ) : (
        <>
          <Progress label={writeStep(t, job)} percent={Math.round((read / pages.length) * 100)} />
          <p className="mt-3 text-secondary">{t('convert.running.saved', { count, folder })}</p>
          <p className="text-secondary">{t('convert.running.keeps')}</p>
        </>
      )}
    </Dialog>
  );
}

/**
 * An export that is over.
 *
 * @param {object} props
 * @param {import('../../stores/export-store.js').ExportJob} props.job The export.
 * @returns {import('react').JSX.Element} The dialog.
 */
function Result({ job }) {
  const { t } = useTranslation();
  const [problem, setProblem] = useState(/** @type {string | null} */ (null));
  const { title, text } = writeResult(t, job);
  const Icon = { saved: CircleCheck, failed: CircleAlert }[/** @type {string} */ (job.state)];
  return (
    <Dialog
      isOpen
      onClose={closeExport}
      title={title}
      icon={Icon ?? Info}
      actions={
        <>
          {job.file !== null && (
            <Button icon={FolderOpen} onPress={() => void showInFolder(job).then(setProblem)}>
              {t('convert.result.show')}
            </Button>
          )}
          <Button look="primary" autoFocus onPress={closeExport}>
            {t('control.close')}
          </Button>
        </>
      }
    >
      <p role="status" className="break-words">
        {text}
      </p>
      <div role="alert" className="mt-3 empty:hidden">
        {problem && (
          <Notice tone="danger" title={t('convert.result.notShown')} text={t(`error.${problem}`)} />
        )}
      </div>
    </Dialog>
  );
}
