/**
 * @file Asks how to save, and what to do with changes before a document is closed.
 */
import { Save, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useDocumentsStore } from '../../stores/documents-store.js';
import { useEditsStore } from '../../stores/edits-store.js';
import { useQuestionStore } from '../../stores/saving.js';
import { Button } from '../common/Button.jsx';
import { Dialog } from '../common/Dialog.jsx';

/**
 * Draws the question that waits for an answer.
 *
 * @returns {import('react').JSX.Element | null} The dialog.
 */
export function QuestionDialog() {
  const { t } = useTranslation();
  const question = useQuestionStore((state) => state.question);
  const name = useDocumentsStore(
    (state) => state.documents.find(({ id }) => id === question?.id)?.name ?? '',
  );
  const isSigned = useEditsStore((state) => state[question?.id ?? 0]?.isSigned ?? false);
  if (!question) return null;
  const { kind, answer } = question;
  const cancel = <Button onPress={() => answer('cancel')}>{t('control.cancel')}</Button>;
  if (kind === 'close') {
    return (
      <Dialog
        isOpen
        onClose={() => answer('cancel')}
        title={t('saving.closeTitle', { name })}
        icon={TriangleAlert}
        actions={
          <>
            {cancel}
            <Button onPress={() => answer('discard')}>{t('saving.discard')}</Button>
            <Button look="primary" autoFocus onPress={() => answer('save')}>
              {t('saving.save')}
            </Button>
          </>
        }
      >
        <p className="text-secondary">{t('saving.closeText')}</p>
      </Dialog>
    );
  }
  return (
    <Dialog
      isOpen
      onClose={() => answer('cancel')}
      title={t(isSigned ? 'saving.signedTitle' : 'saving.askTitle')}
      icon={isSigned ? TriangleAlert : Save}
      actions={
        <>
          {cancel}
          {!isSigned && <Button onPress={() => answer('save')}>{t('saving.replace')}</Button>}
          <Button look="primary" autoFocus onPress={() => answer('copy')}>
            {t('saving.copy')}
          </Button>
        </>
      }
    >
      <p className="break-words text-secondary">
        {t(isSigned ? 'saving.signedText' : 'saving.askText', { name })}
      </p>
    </Dialog>
  );
}
