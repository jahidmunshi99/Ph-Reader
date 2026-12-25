/**
 * @file Says at the top of the window that an export in the background is over.
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { Banner } from '../../components/common/Message.jsx';
import { showDocument, useDocumentsStore } from '../../stores/documents-store.js';
import { closeExportNote, useExportStore } from '../../stores/export-store.js';
import { showInFolder, writeResult } from './export-words.js';

/**
 * Draws the message when there is one.
 *
 * @returns {import('react').JSX.Element | null} The banner.
 */
export function ExportNote() {
  const job = useExportStore(({ jobs, noteId }) => jobs.find(({ id }) => id === noteId));
  return job ? <Note key={job.id} job={job} /> : null;
}

/**
 * The message.
 *
 * @param {object} props
 * @param {import('../../stores/export-store.js').ExportJob} props.job An export that is over.
 * @returns {import('react').JSX.Element} The banner.
 */
function Note({ job }) {
  const { t } = useTranslation();
  const [problem, setProblem] = useState(/** @type {string | null} */ (null));
  const { state, file, opened } = job;
  const isOpen = useDocumentsStore(({ documents }) =>
    documents.some(({ id }) => id === opened?.id),
  );
  const { title, text } = writeResult(t, job);
  const tone = state === 'failed' ? 'danger' : state === 'empty' ? 'info' : 'success';
  return (
    <Banner
      tone={problem ? 'danger' : tone}
      title={problem ? t('convert.result.notShown') : title}
      text={problem ? t(`error.${problem}`) : text}
      onClose={closeExportNote}
      actions={
        <>
          {file !== null && !problem && (
            <Button size="toolbar" onPress={() => void showInFolder(job).then(setProblem)}>
              {t('convert.result.show')}
            </Button>
          )}
          {opened && isOpen && (
            <Button
              size="toolbar"
              onPress={() => {
                closeExportNote();
                showDocument(opened.id);
              }}
            >
              {t('jobs.open')}
            </Button>
          )}
        </>
      }
    />
  );
}
