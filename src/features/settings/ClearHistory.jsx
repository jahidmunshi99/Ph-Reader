/**
 * @file The button in Settings that removes the recent files and their previews.
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { clearRecent, useRecentStore } from '../../stores/recent-store.js';

/**
 * Draws the button and its question.
 *
 * @returns {import('react').JSX.Element} The button.
 */
export function ClearHistory() {
  const { t } = useTranslation();
  const [isAsking, setIsAsking] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const isEmpty = useRecentStore((state) => state.files?.length === 0);
  const close = () => {
    setIsAsking(false);
    setHasFailed(false);
  };
  const clear = async () => {
    if (await clearRecent()) close();
    else setHasFailed(true);
  };
  return (
    <>
      <Button
        onPress={() => setIsAsking(true)}
        unavailableReason={isEmpty ? t('settings.history.empty') : undefined}
      >
        {t('settings.history.clear')}
      </Button>
      <Dialog
        isOpen={isAsking}
        onClose={close}
        title={t('settings.history.title')}
        actions={
          <>
            <Button autoFocus onPress={close}>
              {t('control.cancel')}
            </Button>
            <Button look="danger" onPress={clear}>
              {t('settings.history.confirm')}
            </Button>
          </>
        }
      >
        <p>{t('settings.history.question')}</p>
        <p role="alert" className="mt-2 font-semibold text-danger-base">
          {hasFailed && t('settings.history.failed')}
        </p>
      </Dialog>
    </>
  );
}
