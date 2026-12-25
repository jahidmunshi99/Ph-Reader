/**
 * @file The banner that says that the last saving failed (S24): why, that nothing is lost, and what
 * can be done now.
 */
import { Save } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { Banner } from '../../components/common/Message.jsx';
import { closeSaveProblem, useEditsStore, writeDocument } from '../../stores/edits-store.js';
import { formatSize } from '../../utils/format-size.js';

/** Trying the same again cannot help with these. */
const LASTING = ['FILE_CHANGED', 'PDF_NOT_EDITABLE'];

/**
 * Draws the banner when there is something to say.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {string} props.name File name.
 * @returns {import('react').JSX.Element | null} The banner.
 */
export function NotSaved({ id, name }) {
  const { t, i18n } = useTranslation();
  const edits = useEditsStore((state) => state[id]);
  if (edits?.state !== 'ready' || !edits.problem) return null;
  const { problem, notSaved } = edits;
  const isCopy = notSaved?.isCopy ?? false;
  const close = () => closeSaveProblem(id);
  const again = () => void writeDocument(id, isCopy, true);
  if (problem === 'ENGINE_FAILED') {
    return (
      <Banner
        tone="info"
        title={t('saving.helper.title')}
        text={t('saving.helper.text', { name })}
        onClose={close}
        actions={<Button onPress={again}>{t('saving.helper.again')}</Button>}
      />
    );
  }
  const [free, needed] = notSaved?.space ?? [];
  const reason =
    free !== undefined && needed !== undefined
      ? t('saving.disk', {
          free: formatSize(free, i18n.language),
          needed: formatSize(needed, i18n.language),
        })
      : t(`error.${problem}`);
  return (
    <Banner
      tone="danger"
      title={isCopy ? t('saving.copyFailed') : t('saving.failed', { name })}
      text={t(problem === 'DISK_FULL' ? 'saving.stillHere' : 'saving.stillOpen', { reason })}
      onClose={close}
      actions={
        <>
          {!LASTING.includes(problem) && <Button onPress={again}>{t('saving.again')}</Button>}
          <Button look="primary" icon={Save} onPress={() => void writeDocument(id, true)}>
            {t(LASTING.includes(problem) ? 'saving.copy' : 'saving.elsewhere')}
          </Button>
        </>
      }
    />
  );
}
