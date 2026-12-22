/**
 * @file The Jobs panel (S23). No part of the app starts long tasks yet, so it is empty.
 */
import { useTranslation } from 'react-i18next';
import { RightPanel } from '../../components/layout/RightPanel.jsx';
import { togglePanel } from '../../stores/window-store.js';

/**
 * Draws the panel.
 *
 * @returns {import('react').JSX.Element} The panel.
 */
export function JobsPanel() {
  const { t } = useTranslation();
  return (
    <RightPanel title={t('jobs.title')} onClose={() => togglePanel('jobs')}>
      <p className="font-semibold">{t('jobs.empty')}</p>
      <p className="text-secondary">{t('jobs.emptyText')}</p>
    </RightPanel>
  );
}
