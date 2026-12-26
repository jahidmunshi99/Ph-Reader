/**
 * @file The button to the place where Windows lets the person choose the app for PDF files. No app can
 * choose that itself. macOS has no such place, so there the words beside it explain the way.
 */
import { CircleAlert } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { logProblem } from '../../services/native/log.js';
import { openDefaultApps } from '../../services/native/settings.js';

/**
 * Draws the button, and says when Windows Settings did not open.
 *
 * @returns {import('react').JSX.Element} The button.
 */
export function DefaultAppButton() {
  const { t } = useTranslation();
  const [hasFailed, setHasFailed] = useState(false);
  const open = async () => {
    setHasFailed(false);
    try {
      await openDefaultApps();
    } catch (error) {
      setHasFailed(true);
      await logProblem('settings', error);
    }
  };
  return (
    <div className="flex flex-col items-start gap-1.5">
      <Button onPress={() => void open()}>{t('settings.defaultApp.open')}</Button>
      <p role="alert" className="flex items-center gap-1.5 text-small empty:hidden">
        {hasFailed && (
          <>
            <CircleAlert size={14} aria-hidden="true" className="text-danger-base" />
            {t('settings.defaultApp.failed')}
          </>
        )}
      </p>
    </div>
  );
}
