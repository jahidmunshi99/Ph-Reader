/**
 * @file The dialog about updates (S21): what is new, how far the download is, and what went wrong. It
 * opens only when the person asks for it.
 */
import { CircleCheck, RefreshCw, ShieldCheck, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import logo from '../../assets/logo.svg';
import { usePlatform } from '../../app/platform.js';
import { Button, LinkButton } from '../../components/common/Button.jsx';
import { Checkbox } from '../../components/common/Choice.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { Progress } from '../../components/common/Progress.jsx';
import { useExportStore } from '../../stores/export-store.js';
import { useRecogniseStore } from '../../stores/recognise-store.js';
import { useSettingsStore } from '../../stores/settings-store.js';
import {
  checkNow,
  download,
  install,
  isBusyWithFiles,
  setAutomatic,
  skipVersion,
  stopDownload,
  useUpdatesStore,
} from '../../stores/updates-store.js';
import { showDialog, useWindowStore } from '../../stores/window-store.js';
import { formatSize } from '../../utils/format-size.js';
import { ChangeLists } from './ChangeLists.jsx';
import { UpdateSteps } from './UpdateSteps.jsx';

const close = () => showDialog(null);

/**
 * Draws the dialog when it is open.
 *
 * @returns {import('react').JSX.Element} The dialog.
 */
export function UpdateDialog() {
  const { t } = useTranslation();
  const isOpen = useWindowStore((state) => state.dialog === 'updates');
  const { step, news, failedAt } = useUpdatesStore();
  // For a moment, before the check begins.
  const shown = step === 'idle' ? 'checking' : step;
  const { body, actions } = PARTS[shown];
  const Body = body;
  const Actions = actions;
  const title = shown === 'failed' && failedAt === 'check' ? 'failedCheck' : shown;
  return (
    <Dialog
      isOpen={isOpen}
      onClose={close}
      width={shown === 'available' ? 'medium' : 'small'}
      icon={shown === 'failed' ? TriangleAlert : RefreshCw}
      title={t(`updates.title.${title}`, { version: news?.version })}
      actions={<Actions />}
    >
      <Body />
    </Dialog>
  );
}

/** @type {Record<Exclude<import('../../stores/updates-store.js').UpdatesState['step'], 'idle'>, { body: () => import('react').ReactNode, actions: () => import('react').ReactNode }>} */
const PARTS = {
  checking: { body: Checking, actions: CloseButton },
  upToDate: { body: UpToDate, actions: CloseButton },
  available: { body: Available, actions: AvailableActions },
  downloading: { body: Downloading, actions: DownloadingActions },
  ready: { body: Ready, actions: ReadyActions },
  installing: { body: Installing, actions: () => null },
  failed: { body: Failed, actions: FailedActions },
};

/**
 * The only button of an answer that needs nothing.
 *
 * @returns {import('react').JSX.Element} The button.
 */
function CloseButton() {
  const { t } = useTranslation();
  return (
    <Button look="primary" autoFocus onPress={close}>
      {t('control.close')}
    </Button>
  );
}

/**
 * GitHub is being asked.
 *
 * @returns {import('react').JSX.Element} The words.
 */
function Checking() {
  const { t } = useTranslation();
  return <p role="status">{t('updates.looking')}</p>;
}

/**
 * This version is the newest. The daily check can be switched here too.
 *
 * @returns {import('react').JSX.Element} The answer.
 */
function UpToDate() {
  const { t } = useTranslation();
  const { info } = usePlatform();
  const isAutomatic = useSettingsStore((state) => state.settings.checkUpdates === true);
  return (
    <>
      <div role="status" className="flex items-center gap-4">
        <span className="grid size-11 shrink-0 place-content-center rounded-full bg-success-soft text-success-base">
          <CircleCheck size={24} aria-hidden="true" />
        </span>
        <div>
          <p className="text-title-s font-bold">{t('updates.newest')}</p>
          <p className="text-secondary">
            {t('updates.newestText', { version: info?.version ?? '' })}
          </p>
        </div>
      </div>
      <div className="mt-4 border-t border-line-divider pt-3">
        <Checkbox isChecked={isAutomatic} onChange={(isOn) => void setAutomatic(isOn)}>
          {t('updates.automatic')}
        </Checkbox>
        <p className="pl-6 text-small text-secondary">{t('updates.automaticText')}</p>
      </div>
    </>
  );
}

/**
 * The newer version and what is different in it.
 *
 * @returns {import('react').JSX.Element | null} The description.
 */
function Available() {
  const { t, i18n } = useTranslation();
  const { os, info } = usePlatform();
  const news = useUpdatesStore((state) => state.news);
  if (!news) return null;
  const { version, size, publishedAt, changes } = news;
  const date =
    publishedAt &&
    new Intl.DateTimeFormat(t('app.dateLocale'), { dateStyle: 'long' }).format(
      new Date(publishedAt),
    );
  return (
    <>
      <div role="status" className="flex items-center gap-4">
        <img src={logo} alt="" className="size-11" />
        <div>
          <p className="text-title-m font-bold">{t('updates.name', { version })}</p>
          <p className="text-secondary">
            {t(date ? 'updates.about' : 'updates.aboutNoDate', {
              current: info?.version ?? '',
              size: formatSize(size, i18n.language),
              date,
            })}
          </p>
        </div>
      </div>
      {/* Long notes scroll here, so that the buttons stay in sight. */}
      <section
        aria-label={t('updates.changes', { version })}
        tabIndex={0}
        className="focus-ring mt-4 max-h-64 overflow-y-auto rounded-card border border-line-divider bg-surface-chrome px-4.5 py-3.5"
      >
        <ChangeLists changes={changes} />
      </section>
      <p className="mt-3.5 flex items-start gap-2 text-secondary">
        <ShieldCheck size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-success-base" />
        {t('updates.signature')}
      </p>
      {os === 'macos' && (
        <p className="mt-2 flex items-start gap-2 text-secondary">
          <TriangleAlert
            size={16}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-warning-base"
          />
          {t('updates.mac')}
        </p>
      )}
    </>
  );
}

/**
 * Skip, later, or download.
 *
 * @returns {import('react').JSX.Element} The buttons.
 */
function AvailableActions() {
  const { t } = useTranslation();
  return (
    <>
      <span className="mr-auto self-center">
        <LinkButton onPress={skipVersion}>{t('updates.skip')}</LinkButton>
      </span>
      <Button onPress={close}>{t('updates.later')}</Button>
      <Button look="primary" autoFocus onPress={() => void download()}>
        {t('updates.download')}
      </Button>
    </>
  );
}

/**
 * How far the download is.
 *
 * @returns {import('react').JSX.Element} The steps and the bar.
 */
function Downloading() {
  const { t, i18n } = useTranslation();
  const { news, received } = useUpdatesStore();
  const size = news?.size ?? 1;
  const isComplete = received >= size;
  const write = (/** @type {number} */ bytes) => formatSize(bytes, i18n.language);
  return (
    <>
      <UpdateSteps at={isComplete ? 'verify' : 'download'} />
      <div className="mt-4">
        <Progress
          label={t('updates.progress', { received: write(received), size: write(size) })}
          percent={(received / size) * 100}
        />
      </div>
      <p className="mt-3">{t('updates.keepReading')}</p>
      <p role="status" className="sr-only">
        {isComplete && t('updates.verifying')}
      </p>
    </>
  );
}

/**
 * Cancel or hide.
 *
 * @returns {import('react').JSX.Element} The buttons.
 */
function DownloadingActions() {
  const { t } = useTranslation();
  return (
    <>
      <Button onPress={() => void stopDownload()}>{t('control.cancel')}</Button>
      <Button look="primary" autoFocus onPress={close}>
        {t('updates.hide')}
      </Button>
    </>
  );
}

/**
 * The new version is there and waits for the restart.
 *
 * @returns {import('react').JSX.Element} The words.
 */
function Ready() {
  const { t } = useTranslation();
  const problem = useUpdatesStore((state) => state.problem);
  return (
    <>
      <UpdateSteps at="install" />
      <p role="status" className="mt-4">
        {t('updates.readyText')}
      </p>
      <div role="alert" className="mt-3 empty:hidden">
        {problem && (
          <Notice tone="warning" title={t('updates.title.failed')} text={t(`error.${problem}`)} />
        )}
      </div>
    </>
  );
}

/**
 * Later, or restart now. Files that are being made finish first.
 *
 * @returns {import('react').JSX.Element} The buttons.
 */
function ReadyActions() {
  const { t } = useTranslation();
  // Drawn again when a job ends.
  useExportStore();
  useRecogniseStore();
  return (
    <>
      <Button onPress={close}>{t('updates.later')}</Button>
      <Button
        look="primary"
        autoFocus
        unavailableReason={isBusyWithFiles() ? t('updates.busy') : undefined}
        onPress={() => void install()}
      >
        {t('updates.restart')}
      </Button>
    </>
  );
}

/**
 * The last moment of this version.
 *
 * @returns {import('react').JSX.Element} The words.
 */
function Installing() {
  const { t } = useTranslation();
  return (
    <>
      <UpdateSteps at="install" />
      <p role="status" className="mt-4">
        {t('updates.installing')}
      </p>
    </>
  );
}

/**
 * What went wrong, that the old version still works, and what can be done.
 *
 * @returns {import('react').JSX.Element} The words.
 */
function Failed() {
  const { t } = useTranslation();
  const { info } = usePlatform();
  const { problem, failedAt } = useUpdatesStore();
  const isBad = problem === 'UPDATE_NOT_VERIFIED';
  return (
    <>
      {failedAt !== 'check' && (
        <div className="mb-4">
          <UpdateSteps at={isBad ? 'verify' : failedAt} hasFailed />
        </div>
      )}
      <p role="alert">{t(`error.${problem ?? 'INTERNAL'}`)}</p>
      <p className="mt-2 text-secondary">
        {t('updates.stillWorks', { version: info?.version ?? '' })} {isBad && t('updates.again')}
      </p>
    </>
  );
}

/**
 * Close, try again, and for a bad file also a way to report it.
 *
 * @returns {import('react').JSX.Element} The buttons.
 */
function FailedActions() {
  const { t } = useTranslation();
  const { problem, failedAt, news } = useUpdatesStore();
  const isOverForNow = problem === 'APP_NOT_INSTALLED';
  const mustCheck = failedAt === 'check' || !news;
  return (
    <>
      {problem !== 'UPDATE_UNREACHABLE' && !isOverForNow && (
        <span className="mr-auto self-center">
          <LinkButton onPress={() => showDialog('reportProblem')}>{t('updates.report')}</LinkButton>
        </span>
      )}
      <Button look={isOverForNow ? 'primary' : 'secondary'} autoFocus onPress={close}>
        {t('control.close')}
      </Button>
      {!isOverForNow && (
        <Button look="primary" onPress={() => void (mustCheck ? checkNow() : download())}>
          {t(mustCheck ? 'updates.tryAgain' : 'updates.downloadAgain')}
        </Button>
      )}
    </>
  );
}
