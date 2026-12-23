/**
 * @file Asks for the password of a protected document (S14). The password is only passed on.
 */
import { Lock } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { PasswordField } from '../../components/common/Field.jsx';
import { closeDocument, givePassword } from '../../stores/documents-store.js';

/**
 * Draws the dialog. Cancel closes the document.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The document.
 * @returns {import('react').JSX.Element} The dialog.
 */
export function PasswordDialog({ document }) {
  const { t } = useTranslation();
  const { id, name, isPasswordWrong } = document;
  const [password, setPassword] = useState('');
  const cancel = () => closeDocument(id);
  const open = () => {
    if (password) givePassword(id, password);
  };
  return (
    <Dialog
      isOpen
      onClose={cancel}
      title={t('reader.password.title')}
      icon={Lock}
      actions={
        <>
          <Button onPress={cancel}>{t('control.cancel')}</Button>
          <Button look="primary" onPress={open}>
            {t('reader.password.open')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="break-words text-secondary">{t('reader.password.text', { name })}</p>
        <PasswordField
          label={t('reader.password.label')}
          value={password}
          onChange={setPassword}
          onEnter={open}
          error={isPasswordWrong && !password ? t('reader.password.wrong') : undefined}
        />
        <p className="text-small text-secondary">{t('reader.password.notKept')}</p>
      </div>
    </Dialog>
  );
}
