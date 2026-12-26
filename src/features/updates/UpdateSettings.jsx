/**
 * @file The section Updates in Settings (S20): whether there is a newer version, and which versions
 * ran on this computer. The switches between them are rows like all others.
 */
import { Check, Clock3, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePlatform } from '../../app/platform.js';
import { Button, LinkButton } from '../../components/common/Button.jsx';
import { useSettingsStore } from '../../stores/settings-store.js';
import {
  download,
  openUpdates,
  skipVersion,
  useUpdatesStore,
  waitingVersion,
} from '../../stores/updates-store.js';
import { showDialog } from '../../stores/window-store.js';
import { classNames } from '../../utils/class-names.js';
import { formatOpened } from '../../utils/format-opened.js';
import { releasePage } from '../help/links.js';
import { LinkDialog } from '../reader/LinkDialog.jsx';
import { ChangeLists } from './ChangeLists.jsx';

/**
 * Draws the card with the state of updates.
 *
 * @returns {import('react').JSX.Element} The card.
 */
export function UpdateStatus() {
  const { t } = useTranslation();
  const { info } = usePlatform();
  const { checkedAt, step, news } = useUpdatesStore();
  const isAutomatic = useSettingsStore((state) => state.settings.checkUpdates === true);
  const version = waitingVersion();
  const known = step === 'downloading' || step === 'ready' ? step : 'available';
  const state = version ? known : isAutomatic ? 'on' : 'off';
  const Icon = state === 'off' ? Clock3 : RefreshCw;
  const checked = checkedAt
    ? t('updates.checkedAt', {
        time: formatOpened(new Date(checkedAt), new Date(), t('app.dateLocale')),
      })
    : t('updates.neverChecked');
  const isNews = state === 'available' && news !== null;
  const button = { available: 'seeNew', downloading: 'show', ready: 'restart' }[known];
  const main = isNews ? (
    <Button
      look="primary"
      onPress={() => {
        showDialog('updates');
        void download();
      }}
    >
      {t('updates.download')}
    </Button>
  ) : (
    <Button look="primary" onPress={openUpdates}>
      {t(version ? `updates.${button}` : 'updates.checkNow')}
    </Button>
  );
  return (
    <div className="mt-2.5 mb-1 flex flex-wrap items-center gap-4 rounded-card border border-line-control px-4.5 py-4">
      <span
        className={classNames(
          'grid size-10 shrink-0 self-start place-content-center rounded-full',
          state === 'off' ? 'bg-info-soft text-info-base' : 'bg-accent-soft text-accent-base',
        )}
      >
        <Icon size={20} aria-hidden="true" />
      </span>
      <div className="min-w-60 flex-1">
        <p className="text-title-s font-bold">{t(`updates.status.${state}`, { version })}</p>
        <p className="text-secondary">
          {t('updates.have', { version: info?.version ?? '', checked })}
        </p>
        {isNews && (
          <div className="mt-3">
            <ChangeLists changes={news.changes} />
          </div>
        )}
        {state === 'available' && (
          <div className="mt-4 flex flex-wrap items-center gap-4">
            {main}
            <LinkButton onPress={skipVersion}>{t('updates.skip')}</LinkButton>
          </div>
        )}
      </div>
      {state !== 'available' && main}
    </div>
  );
}

/**
 * Draws the versions that ran on this computer.
 *
 * @returns {import('react').JSX.Element | null} The list, or nothing when none is known.
 */
export function UpdateHistory() {
  const { t } = useTranslation();
  const history = useUpdatesStore((state) => state.history);
  const [shown, setShown] = useState(/** @type {string | null} */ (null));
  if (history.length === 0) return null;
  return (
    <>
      <h3 className="mt-6 font-bold">{t('updates.history')}</h3>
      <ul>
        {history.map(({ version, since }) => (
          <li
            key={since}
            className="flex min-h-10 items-center gap-4 border-b border-line-divider py-1.5"
          >
            <span className="w-32 font-semibold">{version}</span>
            <span className="w-36 text-secondary">
              {formatOpened(new Date(since), new Date(), t('app.dateLocale'))}
            </span>
            <span className="flex flex-1 items-center gap-2">
              <Check size={14} strokeWidth={2.5} aria-hidden="true" className="text-success-base" />
              {t('updates.installed')}
            </span>
            <LinkButton
              about={t('updates.whatChangedIn', { version })}
              onPress={() => setShown(version)}
            >
              {t('updates.whatChanged')}
            </LinkButton>
          </li>
        ))}
      </ul>
      {shown && (
        <LinkDialog
          url={releasePage(shown)}
          text={t('updates.pageText', { version: shown })}
          onClose={() => setShown(null)}
        />
      )}
    </>
  );
}
