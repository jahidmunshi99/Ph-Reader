/**
 * @file The banner that says what happened to the settings (S24): replaced, not saved or not read.
 */
import { useTranslation } from 'react-i18next';
import { Banner } from '../../components/common/Message.jsx';
import { closeSettingsProblem, useSettingsStore } from '../../stores/settings-store.js';

/**
 * Draws the banner when there is something to say.
 *
 * @returns {import('react').JSX.Element | null} The banner.
 */
export function SettingsProblem() {
  const { t } = useTranslation();
  const problem = useSettingsStore((state) => state.problem);
  if (!problem) return null;
  return (
    <Banner
      tone="warning"
      title={t(`settingsProblem.${problem}.title`)}
      text={t(`settingsProblem.${problem}.text`)}
      onClose={closeSettingsProblem}
    />
  );
}
