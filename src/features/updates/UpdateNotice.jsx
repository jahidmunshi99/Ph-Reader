/**
 * @file The message that a new version is there (S21). It comes after a check that nobody asked for, so
 * it does not take the focus and can be closed. The mark on Settings stays.
 */
import { RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { usePlatform } from '../../app/platform.js';
import { Button } from '../../components/common/Button.jsx';
import { Banner } from '../../components/common/Message.jsx';
import { useSettingsStore } from '../../stores/settings-store.js';
import {
  closeNotice,
  openUpdates,
  useUpdatesStore,
  waitingVersion,
} from '../../stores/updates-store.js';
import { useWindowStore } from '../../stores/window-store.js';

/**
 * Draws the message while a new version waits and nothing was done about it.
 *
 * @returns {import('react').JSX.Element | null} The message.
 */
export function UpdateNotice() {
  const { t } = useTranslation();
  const { info } = usePlatform();
  const { step, closedNotice } = useUpdatesStore();
  // The version can be skipped there.
  useSettingsStore((state) => state.settings.skippedUpdate);
  const version = waitingVersion();
  // Settings says the same there.
  const isInSettings = useWindowStore(
    ({ tab, settingsSection }) => tab === 'settings' && settingsSection === 'updates',
  );
  if (isInSettings) return null;
  if (!version || version === closedNotice || !['idle', 'available'].includes(step)) return null;
  return (
    <Banner
      tone="info"
      icon={RefreshCw}
      title={t('updates.status.available', { version })}
      text={t('updates.noticeText', { version: info?.version })}
      actions={<Button onPress={openUpdates}>{t('updates.seeNew')}</Button>}
      onClose={closeNotice}
    />
  );
}
