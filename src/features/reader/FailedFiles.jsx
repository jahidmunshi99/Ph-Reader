/**
 * @file The message about chosen or dropped files that could not be opened.
 */
import { useTranslation } from 'react-i18next';
import { Banner } from '../../components/common/Message.jsx';
import { closeFailures, useDocumentsStore } from '../../stores/documents-store.js';

/**
 * Draws the message when there is one.
 *
 * @returns {import('react').JSX.Element | null} The message.
 */
export function FailedFiles() {
  const { t, i18n } = useTranslation();
  const failures = useDocumentsStore((state) => state.failures);
  if (failures.length === 0) return null;
  const names = new Intl.ListFormat(i18n.language).format(failures.map(({ name }) => name));
  const reasons = [...new Set(failures.map(({ code }) => t(`error.${code}`)))];
  return (
    <Banner
      tone="danger"
      title={t('reader.notOpened', { count: failures.length, names })}
      text={reasons.join(' ')}
      onClose={closeFailures}
    />
  );
}
