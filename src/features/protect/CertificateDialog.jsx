/**
 * @file What a certificate says (S16). Everything is shown as it is written there.
 */
import { BadgeInfo } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { writeTime } from './signature-words.js';

/**
 * Draws the dialog.
 *
 * @param {object} props
 * @param {import('../../services/native/signatures.js').Signature} props.signature The signature.
 * @param {() => void} props.onClose Closes it.
 * @returns {import('react').JSX.Element} The dialog.
 */
export function CertificateDialog({ signature: { certificate, root, identity }, onClose }) {
  const { t, i18n } = useTranslation();
  const time = (/** @type {string | undefined} */ value) => writeTime(value ?? '', i18n.language);
  const isKnown = identity === 'trusted' || identity === 'trustedBefore';
  const rows = [
    ['subject', certificate?.subject],
    ['organization', certificate?.organization],
    ['issuer', certificate?.issuer],
    ['root', isKnown ? root : ''],
    ['from', time(certificate?.from)],
    ['until', time(certificate?.until)],
    ['serial', certificate?.serial],
    ['fingerprint', certificate?.fingerprint],
  ];
  return (
    <Dialog
      isOpen
      onClose={onClose}
      title={t('signatures.certificate.title')}
      icon={BadgeInfo}
      width="medium"
      actions={<Button onPress={onClose}>{t('control.close')}</Button>}
    >
      <dl className="mb-3 divide-y divide-line-divider">
        {rows
          .filter(([, value]) => value)
          .map(([key, value]) => (
            <div key={key} className="grid grid-cols-[10rem_1fr] gap-4 py-1.5">
              <dt className="text-secondary">{t(`signatures.certificate.${key}`)}</dt>
              <dd className="min-w-0 break-all select-text">{value}</dd>
            </div>
          ))}
      </dl>
      <Notice
        tone="info"
        title={t('signatures.certificate.notRevoked')}
        text={t('signatures.certificate.notRevokedText')}
      />
    </Dialog>
  );
}
