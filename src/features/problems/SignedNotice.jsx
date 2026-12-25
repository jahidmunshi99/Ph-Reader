/**
 * @file The banner that says that a document has digital signatures, before something breaks them (S24).
 */
import { Signature } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { LinkButton } from '../../components/common/Button.jsx';
import { Banner } from '../../components/common/Message.jsx';
import { useEditsStore } from '../../stores/edits-store.js';
import {
  checkSignatures,
  closeSignedNotice,
  toggleSignatures,
  useSignaturesStore,
} from '../../stores/signatures-store.js';
import { useIsSignaturesShown } from '../protect/SignaturesPanel.jsx';
import { writeTime } from '../protect/signature-words.js';

/**
 * Draws the banner when the document is signed, unless its signatures are shown anyway.
 *
 * @param {object} props
 * @param {number} props.id A ready document.
 * @returns {import('react').JSX.Element | null} The banner.
 */
export function SignedNotice({ id }) {
  const { t, i18n } = useTranslation();
  const isSigned = useEditsStore((state) => state[id]?.isSigned ?? false);
  const isClosed = useSignaturesStore((state) => state.closedNotices.includes(id));
  const found = useSignaturesStore((state) => state.checked[id]?.found);
  const isListShown = useIsSignaturesShown();
  const isShown = isSigned && !isClosed && !isListShown;
  useEffect(() => {
    if (isShown) void checkSignatures(id);
  }, [id, isShown]);
  if (!isShown) return null;
  const people = found?.signatures.filter(({ kind }) => kind !== 'time') ?? [];
  // Without an answer it is only known that there is a signature.
  const count = Math.max(1, people.length);
  const names = [...new Set(people.map(({ signer }) => signer))].filter(Boolean);
  const day = people.length === 1 ? writeTime(people[0]?.time ?? '', i18n.language, true) : '';
  const by =
    names.length > 0 &&
    t(day ? 'saving.signed.by' : 'saving.signed.byNoDay', {
      names: new Intl.ListFormat(i18n.language).format(names),
      day,
    });
  const text = [by, t('saving.signed.text', { count })].filter(Boolean).join(' ');
  return (
    <Banner
      tone="warning"
      icon={Signature}
      title={people.length > 0 ? t('saving.signed.title', { count }) : t('saving.signedTitle')}
      text={text}
      onClose={() => closeSignedNotice(id)}
      actions={
        <LinkButton onPress={toggleSignatures}>{t('saving.signed.see', { count })}</LinkButton>
      }
    />
  );
}
