/**
 * @file Makes a PDF from an office file with LibreOffice, which the person installs themselves (S18).
 */
import { FileInput, FolderOpen } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { findOffice, pickMaterial } from '../../services/native/conversion.js';
import { openLink } from '../../services/native/documents.js';
import { logProblem } from '../../services/native/log.js';
import { exportOffice, setOfficeFile, useExportStore } from '../../stores/export-store.js';
import { showDialog } from '../../stores/window-store.js';
import { formatSize } from '../../utils/format-size.js';

const DOWNLOAD = 'https://www.libreoffice.org/download/';

/**
 * Draws the dialog.
 *
 * @returns {import('react').JSX.Element} The dialog.
 */
export function OfficeDialog() {
  const { t, i18n } = useTranslation();
  const file = useExportStore((state) => state.officeFile);
  const [isThere, setIsThere] = useState(/** @type {boolean | null} */ (null));
  const [isStillMissing, setIsStillMissing] = useState(false);
  const [problem, setProblem] = useState(/** @type {string | null} */ (null));

  const showFailure = (/** @type {unknown} */ error) => {
    setProblem(/** @type {{ code?: string }} */ (error).code ?? 'INTERNAL');
    void logProblem('office', error);
  };
  const look = async (/** @type {boolean} */ isChoosing) => {
    setProblem(null);
    try {
      const isFound = await findOffice(isChoosing);
      setIsThere(isFound);
      setIsStillMissing(!isFound);
    } catch (error) {
      showFailure(error);
    }
  };
  useEffect(() => {
    findOffice(false).then(setIsThere, (error) => {
      setIsThere(false);
      void logProblem('office', error);
    });
  }, []);
  const choose = async () => {
    setProblem(null);
    try {
      const { documents, failures } = await pickMaterial('office');
      if (documents[0]) setOfficeFile(documents[0]);
      if (failures[0]) setProblem(failures[0].code);
    } catch (error) {
      showFailure(error);
    }
  };
  const close = () => {
    showDialog(null);
    setOfficeFile(null);
  };

  const reason =
    isThere === null
      ? t('convert.office.looking')
      : !isThere
        ? t('convert.office.needsProgram')
        : file
          ? undefined
          : t('convert.office.needsFile');
  return (
    <Dialog
      isOpen
      onClose={close}
      title={t('convert.office.title')}
      icon={FileInput}
      width="medium"
      actions={
        <>
          <Button onPress={close}>{t('control.cancel')}</Button>
          <Button look="primary" onPress={() => void exportOffice()} unavailableReason={reason}>
            {t('convert.make')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex min-w-0 flex-col items-start gap-1.5">
          <Button icon={FolderOpen} autoFocus onPress={() => void choose()}>
            {t(file ? 'convert.other' : 'convert.office.choose')}
          </Button>
          <p className="max-w-full truncate text-secondary">
            {file ? (
              <>
                <bdi className="font-semibold text-primary">{file.name}</bdi>
                {` · ${formatSize(file.size, i18n.language)}`}
              </>
            ) : (
              t('convert.office.kinds')
            )}
          </p>
        </div>
        <div role="status" className="flex flex-col gap-2.5 empty:hidden">
          {isThere === false && (
            <>
              <Notice
                tone="warning"
                title={t('convert.office.missing')}
                text={t(isStillMissing ? 'convert.office.stillMissing' : 'convert.office.what')}
              />
              <div className="flex flex-wrap gap-2">
                <Button onPress={() => void openLink(DOWNLOAD).catch(showFailure)}>
                  {t('convert.office.get')}
                </Button>
                <Button onPress={() => void look(false)}>{t('convert.office.again')}</Button>
                <Button onPress={() => void look(true)}>{t('convert.office.locate')}</Button>
              </div>
              <p className="text-small text-secondary">
                {t('convert.office.address', { address: new URL(DOWNLOAD).host })}
              </p>
            </>
          )}
        </div>
        {isThere && (
          <Notice
            tone="info"
            title={t('convert.office.local')}
            text={t('convert.office.fidelity')}
          />
        )}
        <div role="alert" className="empty:hidden">
          {problem && (
            <Notice tone="danger" title={t('convert.notMade')} text={t(`error.${problem}`)} />
          )}
        </div>
      </div>
    </Dialog>
  );
}
