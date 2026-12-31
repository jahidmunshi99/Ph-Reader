/**
 * @file Saves the comments of a document as a plain text file (S07). The PDF stays as it is.
 */
import { CircleCheck, MessageSquareText } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { writeComments } from '../../services/export/comment-list.js';
import { stemOf } from '../../services/export/names.js';
import { isObject } from '../../services/marks/geometry.js';
import { logProblem } from '../../services/native/log.js';
import { saveText } from '../../services/native/recognition.js';
import { startEdits, useEditsStore } from '../../stores/edits-store.js';
import { showDialog } from '../../stores/window-store.js';

/** Letters that the preview shows. */
const SHOWN = 3000;

/**
 * Draws the dialog.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document A ready document.
 * @returns {import('react').JSX.Element} The dialog.
 */
export function CommentsDialog({ document: { id, name } }) {
  const { t } = useTranslation();
  const edits = useEditsStore((state) => state[id]);
  const [problem, setProblem] = useState(/** @type {string | null} */ (null));
  const [isSaved, setIsSaved] = useState(false);
  useEffect(() => void startEdits(id), [id]);

  const text = useMemo(() => {
    if (edits?.state !== 'ready') return null;
    const { marks, order } = edits.now;
    const time = new Intl.DateTimeFormat(t('app.dateLocale'), {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
    const positionOf = (/** @type {number} */ page) =>
      order ? order.findIndex((placed) => placed.page === page) + 1 : page;
    return writeComments(
      marks.filter((mark) => !isObject(mark)),
      positionOf,
      {
        page: (page) => t('convert.text.pageTitle', { page }),
        kind: (kind) => t(`review.kind.${kind}`),
        author: (author) => author || t('review.nobody'),
        time: (created) => {
          const date = new Date(created);
          return Number.isNaN(date.getTime()) ? '' : time.format(date);
        },
        state: (isResolved) => t(isResolved ? 'review.isResolved' : 'review.isOpen'),
        reply: t('convert.comments.reply'),
      },
    );
  }, [edits?.state, edits?.now, t]);

  const close = () => showDialog(null);
  const save = async () => {
    if (!text) return;
    setProblem(null);
    try {
      const file = t('convert.comments.file', { name: stemOf(name) });
      if (await saveText(id, `${file}.txt`, text)) setIsSaved(true);
    } catch (error) {
      setProblem(/** @type {{ code?: string }} */ (error).code ?? 'INTERNAL');
      await logProblem('comments', error);
    }
  };

  if (isSaved) {
    return (
      // A dialog of its own, so that the focus goes to its button.
      <Dialog
        key="result"
        isOpen
        onClose={close}
        title={t('convert.comments.saved')}
        icon={CircleCheck}
        actions={
          <Button look="primary" autoFocus onPress={close}>
            {t('control.close')}
          </Button>
        }
      >
        <p>{t('convert.notChanged', { name })}</p>
      </Dialog>
    );
  }
  const failed = problem ?? (edits?.state === 'failed' ? (edits.problem ?? 'INTERNAL') : null);
  const reason =
    text === null
      ? t(failed ? 'review.failed' : 'review.reading')
      : text === ''
        ? t('review.empty')
        : undefined;
  return (
    <Dialog
      isOpen
      onClose={close}
      title={t('convert.comments.title')}
      icon={MessageSquareText}
      width="medium"
      actions={
        <>
          <Button onPress={close}>{t('control.cancel')}</Button>
          <Button look="primary" onPress={() => void save()} unavailableReason={reason}>
            {t('convert.text.save')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-secondary">{t('convert.comments.about')}</p>
        {text === null && !failed && (
          <p role="status" className="appear-late text-secondary">
            {t('review.reading')}
          </p>
        )}
        {text === '' && <p className="font-semibold">{t('review.empty')}</p>}
        {text && (
          <section aria-label={t('convert.comments.preview')}>
            <pre
              tabIndex={0}
              className="focus-ring max-h-64 overflow-auto rounded-control border border-line-divider bg-surface-canvas p-3 font-sans whitespace-pre-wrap"
            >
              {text.length > SHOWN ? `${text.slice(0, SHOWN)}…` : text}
            </pre>
          </section>
        )}
      </div>
      <div role="alert" className="mt-3 empty:hidden">
        {failed && (
          <Notice
            tone="danger"
            title={t(problem ? 'convert.comments.failed' : 'review.failed')}
            text={t(`error.${failed}`)}
          />
        )}
      </div>
    </Dialog>
  );
}
