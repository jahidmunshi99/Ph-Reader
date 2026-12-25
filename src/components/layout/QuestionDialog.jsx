/**
 * @file Asks how to save, and what to do with changes before a document is closed.
 */
import { FileText, Save, Signature, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useDocumentsStore } from '../../stores/documents-store.js';
import { useEditsStore } from '../../stores/edits-store.js';
import { useQuestionStore } from '../../stores/saving.js';
import { describeSummary } from '../../services/recovery/words.js';
import { summarize } from '../../services/recovery/work.js';
import { Button } from '../common/Button.jsx';
import { Dialog } from '../common/Dialog.jsx';

/**
 * Draws the question that waits for an answer.
 *
 * @returns {import('react').JSX.Element | null} The dialog.
 */
export function QuestionDialog() {
  const { t, i18n } = useTranslation();
  const question = useQuestionStore((state) => state.question);
  const name = useDocumentsStore(
    (state) => state.documents.find(({ id }) => id === question?.id)?.name ?? '',
  );
  const edits = useEditsStore((state) => state[question?.id ?? 0]);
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
  if (edits?.isSigned) {
    const changes = describeSummary(t, i18n.language, summarize(edits));
    return (
      <Dialog
        isOpen
        width="medium"
        onClose={() => answer('cancel')}
        title={t('saving.signature.title')}
        actions={cancel}
      >
        <div className="grid gap-3.5 compact:grid-cols-2">
          <Way
            icon={Signature}
            title={t('saving.signature.keep')}
            text={t('saving.signature.keepText', { changes })}
            action={<Button onPress={() => answer('drop')}>{t('saving.signature.drop')}</Button>}
          />
          <Way
            icon={FileText}
            title={t('saving.signature.save')}
            text={t('saving.signature.saveText')}
            action={
              <Button look="primary" autoFocus onPress={() => answer('copy')}>
                {t('saving.signature.copy')}
              </Button>
            }
          />
        </div>
      </Dialog>
    );
  }
  return (
    <Dialog
      isOpen
      onClose={() => answer('cancel')}
      title={t('saving.askTitle')}
      icon={Save}
      actions={
        <>
          {cancel}
          <Button onPress={() => answer('save')}>{t('saving.replace')}</Button>
          <Button look="primary" autoFocus onPress={() => answer('copy')}>
            {t('saving.copy')}
          </Button>
        </>
      }
    >
      <p className="break-words text-secondary">{t('saving.askText', { name })}</p>
    </Dialog>
  );
}

/**
 * One of two ways to go on, with its button.
 *
 * @param {object} props
 * @param {import('lucide-react').LucideIcon} props.icon Its sign.
 * @param {string} props.title What it is.
 * @param {string} props.text What happens then.
 * @param {import('react').ReactNode} props.action The button.
 * @returns {import('react').JSX.Element} The card.
 */
function Way({ icon: Icon, title, text, action }) {
  return (
    <section className="flex flex-col gap-3 rounded-card border border-line-control bg-surface-chrome p-4">
      <h3 className="flex items-center gap-2.5 text-title-s font-bold">
        <Icon size={20} aria-hidden="true" className="shrink-0 text-accent-base" />
        {title}
      </h3>
      <p className="flex-1">{text}</p>
      <div className="grid">{action}</div>
    </section>
  );
}
