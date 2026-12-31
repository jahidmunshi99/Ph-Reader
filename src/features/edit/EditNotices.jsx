/**
 * @file What Edit has to say about a document: that it or some of its words cannot be changed, that a
 * picture was not added, and that an overlay is not secure.
 */
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { Banner, Notice } from '../../components/common/Message.jsx';
import { startEdits, useEditsStore } from '../../stores/edits-store.js';
import { useReviewStore } from '../../stores/review-store.js';
import { useWindowStore } from '../../stores/window-store.js';
import { useChosenObject } from './edit-actions.js';

/**
 * Draws the messages above the pages.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The document.
 * @returns {import('react').JSX.Element} The messages, often none.
 */
export function EditNotices({ document: { id, mayEdit } }) {
  const { t } = useTranslation();
  const isEdit = useWindowStore((state) => state.workspace === 'edit');
  const state = useEditsStore((state) => state[id]?.state);
  const problem = useEditsStore((state) => state[id]?.problem);
  const pictureProblem = useReviewStore((state) => state.pictureProblem);
  const wordsProblem = useReviewStore((state) => state.wordsProblem);
  return (
    <>
      {isEdit && !mayEdit && (
        <Banner tone="warning" title={t('edit.forbidden')} text={t('review.forbiddenText')} />
      )}
      {isEdit && state === 'failed' && (
        <Banner
          tone="danger"
          title={t('edit.failed')}
          text={t(`error.${problem ?? 'INTERNAL'}`)}
          actions={<Button onPress={() => void startEdits(id)}>{t('review.again')}</Button>}
        />
      )}
      {wordsProblem && (
        <Banner
          tone="warning"
          title={t('edit.wordsFailed')}
          text={t([`edit.wordsProblem.${wordsProblem}`, `error.${wordsProblem}`])}
          onClose={() => useReviewStore.setState({ wordsProblem: null })}
        />
      )}
      {pictureProblem && (
        <Banner
          tone="danger"
          title={t('edit.pictureFailed')}
          text={t(
            pictureProblem === 'NOT_A_PICTURE' ? 'edit.notAPicture' : `error.${pictureProblem}`,
          )}
          onClose={() => useReviewStore.setState({ pictureProblem: null })}
        />
      )}
    </>
  );
}

/**
 * Says that an overlay only covers, while one is made or chosen. It lies over the pages, so that they
 * do not move under the pointer.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @returns {import('react').JSX.Element | null} The place of the message.
 */
export function CoverNotice({ id }) {
  const { t } = useTranslation();
  const isEdit = useWindowStore((state) => state.workspace === 'edit');
  const tool = useReviewStore((state) => state.tool);
  const { object } = useChosenObject(id);
  if (!isEdit) return null;
  return (
    <div
      role="status"
      className="pointer-events-none absolute inset-x-4 bottom-4 z-10 flex justify-center"
    >
      {(object?.kind === 'cover' || tool === 'cover') && (
        <div className="max-w-140 rounded-control bg-surface-raised shadow-popover">
          <Notice tone="warning" title={t('edit.coverTitle')} text={t('edit.coverText')} />
        </div>
      )}
    </div>
  );
}
