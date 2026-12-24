/**
 * @file Messages of the Organize workspace, below its toolbar: the file is signed, it cannot be
 * changed, or a tool failed.
 */
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { Banner } from '../../components/common/Message.jsx';
import { startEdits, useEditsStore } from '../../stores/edits-store.js';
import { useOrganizeStore } from '../../stores/organize-store.js';

/**
 * Draws what the person must know.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document A ready document.
 * @returns {import('react').JSX.Element} The messages.
 */
export function OrganizeNotices({ document: { id, mayOrganize, mayExtract, isProtected } }) {
  const { t } = useTranslation();
  const isSigned = useEditsStore((state) => state[id]?.isSigned);
  const isFailed = useEditsStore((state) => state[id]?.state === 'failed');
  const reason = useEditsStore((state) => state[id]?.problem);
  const { problem, isMaking, said } = useOrganizeStore();
  useEffect(() => void startEdits(id), [id]);
  return (
    <>
      {!mayOrganize && (
        <Banner tone="warning" title={t('organize.forbidden')} text={t('organize.forbiddenText')} />
      )}
      {isProtected && mayExtract && (
        <Banner tone="info" title={t('organize.protected')} text={t('organize.protectedText')} />
      )}
      {isSigned && (
        <Banner tone="warning" title={t('saving.signedTitle')} text={t('saving.signedText')} />
      )}
      {isFailed && (
        <Banner
          tone="danger"
          title={t('organize.notEditable')}
          text={t(`error.${reason ?? 'INTERNAL'}`)}
          actions={<Button onPress={() => void startEdits(id)}>{t('review.again')}</Button>}
        />
      )}
      {problem && (
        <Banner
          tone="danger"
          title={t('organize.failed')}
          text={problem === 'NOT_A_PICTURE' ? t('edit.notAPicture') : t(`error.${problem}`)}
          onClose={() => useOrganizeStore.setState({ problem: null })}
        />
      )}
      <p
        role="status"
        className={isMaking ? 'border-b border-line-divider px-4 py-2 text-secondary' : 'sr-only'}
      >
        {isMaking ? t('organize.making') : said && t(`organize.said.${said.key}`, said.values)}
      </p>
    </>
  );
}
