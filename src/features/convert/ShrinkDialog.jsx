/**
 * @file Makes a copy of a document that takes less space, without changing how anything looks (S18).
 */
import { CircleCheck, FileArchive, Info } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { stemOf } from '../../services/export/names.js';
import { shrinkDocument } from '../../services/native/conversion.js';
import { logProblem } from '../../services/native/log.js';
import { addDocuments } from '../../stores/documents-store.js';
import { sourceOf, startEdits, useEditsStore } from '../../stores/edits-store.js';
import { expectPassword } from '../../stores/loading.js';
import { showDialog } from '../../stores/window-store.js';
import { formatSize } from '../../utils/format-size.js';

/**
 * Draws the dialog.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document A ready document.
 * @returns {import('react').JSX.Element} The dialog.
 */
export function ShrinkDialog({ document }) {
  // The new document is on the screen before the result is; the dialog stays with the old one.
  const [{ id, name, size }] = useState(document);
  const { t, i18n } = useTranslation();
  const isSigned = useEditsStore((state) => state[id]?.isSigned);
  const [isMaking, setIsMaking] = useState(false);
  const [problem, setProblem] = useState(/** @type {string | null} */ (null));
  const [result, setResult] = useState(
    /** @type {{ before: number, after: number, isSaved: boolean } | null} */ (null),
  );
  useEffect(() => void startEdits(id), [id]);

  const close = () => {
    if (!isMaking) showDialog(null);
  };
  const make = async () => {
    setIsMaking(true);
    setProblem(null);
    try {
      const source = await sourceOf(id);
      const { opened, before, after } = await shrinkDocument(
        source,
        t('convert.shrink.name', { name: stemOf(name) }),
      );
      const [file] = opened.documents;
      if (file) {
        if (source.password !== null) expectPassword(file.id, source.password);
        addDocuments(opened);
      }
      // When the person cancelled, they can try again.
      if (file || after >= before) setResult({ before, after, isSaved: file !== undefined });
    } catch (error) {
      setProblem(/** @type {{ code?: string }} */ (error).code ?? 'INTERNAL');
      await logProblem('smaller file', error);
    }
    setIsMaking(false);
  };

  const write = (/** @type {number} */ bytes) => formatSize(bytes, i18n.language);
  if (result) {
    const { before, after, isSaved } = result;
    const percent = Math.max(1, Math.round((1 - after / before) * 100));
    return (
      // A dialog of its own, so that the focus goes to its button.
      <Dialog
        key="result"
        isOpen
        onClose={close}
        title={isSaved ? t('convert.shrink.done', { percent }) : t('convert.shrink.isSmall')}
        icon={isSaved ? CircleCheck : Info}
        actions={
          <Button look="primary" autoFocus onPress={close}>
            {t('control.close')}
          </Button>
        }
      >
        <p role="status">
          {isSaved
            ? t('convert.shrink.doneText', { before: write(before), after: write(after), name })
            : t('convert.shrink.isSmallText')}
        </p>
      </Dialog>
    );
  }
  return (
    <Dialog
      isOpen
      onClose={close}
      title={t('convert.shrink.title')}
      icon={FileArchive}
      actions={
        <>
          <p role="status" className="mr-auto self-center text-secondary">
            {isMaking && t('convert.making')}
          </p>
          {!isMaking && (
            <>
              <Button onPress={close}>{t('control.cancel')}</Button>
              <Button look="primary" autoFocus onPress={() => void make()}>
                {t('convert.shrink.button')}
              </Button>
            </>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="break-words">{t('convert.shrink.now', { name, size: write(size) })}</p>
        <p className="text-secondary">{t('convert.shrink.about')}</p>
        {isSigned && (
          <Notice tone="warning" title={t('recognise.signed')} text={t('recognise.signedText')} />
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
