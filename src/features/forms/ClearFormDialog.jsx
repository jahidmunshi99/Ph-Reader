/**
 * @file Asks before everything that was filled in goes.
 */
import { Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { useWindowStore, showDialog } from '../../stores/window-store.js';
import { shownDocument } from '../reader/reader-actions.js';
import { clearForm } from './form-actions.js';

/**
 * Draws the question while it is open.
 *
 * @returns {import('react').JSX.Element | null} The dialog.
 */
export function ClearFormDialog() {
  const { t } = useTranslation();
  const isOpen = useWindowStore((state) => state.dialog === 'clearForm');
  const document = isOpen ? shownDocument() : null;
  if (!document) return null;
  const close = () => showDialog(null);
  return (
    <Dialog
      isOpen
      onClose={close}
      title={t('forms.clearTitle')}
      icon={Trash2}
      actions={
        <>
          <Button onPress={close}>{t('control.cancel')}</Button>
          <Button
            look="primary"
            autoFocus
            onPress={() => {
              clearForm(document.id);
              close();
            }}
          >
            {t('forms.clearNow')}
          </Button>
        </>
      }
    >
      <p className="text-secondary">{t('forms.clearText')}</p>
    </Dialog>
  );
}
