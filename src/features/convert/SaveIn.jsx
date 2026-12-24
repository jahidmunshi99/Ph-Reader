/**
 * @file The folder that new images go to.
 */
import { FolderOpen } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { logProblem } from '../../services/native/log.js';
import { partsFolder } from '../../services/native/new-files.js';

/**
 * Keeps the name of the folder and draws the button that changes it.
 *
 * @param {number} id The document, whose own folder comes first.
 * @returns {{ folder: string, saveIn: import('react').JSX.Element }} The name of the folder, and what
 *   the person sees.
 */
export function useSaveIn(id) {
  const { t } = useTranslation();
  const [folder, setFolder] = useState('');
  const choose = (/** @type {boolean} */ isChoosing) =>
    partsFolder(id, isChoosing).then(setFolder, (error) => logProblem('export', error));
  useEffect(() => {
    partsFolder(id, false).then(setFolder, (error) => logProblem('export', error));
  }, [id]);
  const saveIn = (
    <div className="flex min-w-0 flex-col gap-1">
      <span aria-hidden="true" className="text-small text-secondary">
        {t('convert.saveIn')}
      </span>
      <Button icon={FolderOpen} className="min-w-0 justify-start" onPress={() => void choose(true)}>
        <span className="sr-only">{t('convert.saveIn')}</span>
        <span className="truncate">{folder}</span>
      </Button>
      <span className="text-small text-secondary">{t('split.noReplace')}</span>
    </div>
  );
  return { folder, saveIn };
}
