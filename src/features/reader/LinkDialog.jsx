/**
 * @file Asks before a link opens something outside the app.
 */
import { ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { openLink } from '../../services/native/documents.js';

/**
 * Draws the dialog with the whole address, because the words of a link can say anything.
 *
 * @param {object} props
 * @param {string} props.url The address.
 * @param {string} [props.text] Why it is opened. Without it: the document wants to.
 * @param {() => void} props.onClose Closes the dialog.
 * @returns {import('react').JSX.Element} The dialog.
 */
export function LinkDialog({ url, text, onClose }) {
  const { t } = useTranslation();
  const [problem, setProblem] = useState(/** @type {string | null} */ (null));
  const open = async () => {
    try {
      await openLink(url);
      onClose();
    } catch (error) {
      setProblem(/** @type {import('../../services/native/call.js').NativeError} */ (error).code);
    }
  };
  return (
    <Dialog
      isOpen
      onClose={onClose}
      title={t('reader.link.title')}
      icon={ExternalLink}
      actions={
        <>
          <Button autoFocus onPress={onClose}>
            {t('control.cancel')}
          </Button>
          <Button look="primary" onPress={open}>
            {t('reader.link.open')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-secondary">{text ?? t('reader.link.text')}</p>
        <p
          dir="ltr"
          className="max-h-40 overflow-y-auto rounded-control border border-line-divider bg-surface-panel px-3 py-2 break-all select-text"
        >
          {url}
        </p>
        <div role="alert">
          {problem && (
            <Notice tone="danger" title={t('reader.link.failed')} text={t(`error.${problem}`)} />
          )}
        </div>
      </div>
    </Dialog>
  );
}
