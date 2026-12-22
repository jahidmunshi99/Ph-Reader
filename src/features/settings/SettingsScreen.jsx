/**
 * @file The Settings tab (S20). It has no settings yet and says so.
 */
import { useTranslation } from 'react-i18next';

/**
 * Draws the Settings page.
 *
 * @returns {import('react').JSX.Element} The page.
 */
export function SettingsScreen() {
  const { t } = useTranslation();
  return (
    <div className="p-10">
      <h1 className="mb-2 text-title-l font-bold">{t('settings.title')}</h1>
      <p>{t('settings.notYet')}</p>
    </div>
  );
}
