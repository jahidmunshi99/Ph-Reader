/**
 * @file Offers unsaved work from before a crash (S24): the list on Home, a short message beside
 * anything else, and a message when work cannot be kept now.
 */
import { Clock, FileText } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, LinkButton } from '../../components/common/Button.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { Banner } from '../../components/common/Message.jsx';
import {
  closeKeepProblem,
  discardAll,
  hideOffer,
  restore,
  useRecoveryStore,
} from '../../stores/recovery-store.js';
import { openWorkspace } from '../../stores/window-store.js';
import { describeSummary, describeTime } from '../../services/recovery/words.js';

/** @typedef {import('../../stores/recovery-store.js').KeptWork} KeptWork */

/**
 * Draws what there is to say.
 *
 * @param {object} props
 * @param {boolean} props.isHome Whether Home is shown below.
 * @returns {import('react').JSX.Element} The messages, usually none.
 */
export function RecoveredWork({ isHome }) {
  const { t } = useTranslation();
  const { offers, isHidden, isBusy, isKeeping } = useRecoveryStore();
  return (
    <>
      {!isKeeping && (
        <Banner
          tone="warning"
          title={t('recovery.notKept')}
          text={t('recovery.notKeptText')}
          onClose={closeKeepProblem}
        />
      )}
      {offers.length > 0 && isHome && <Offers offers={offers} />}
      {offers.length > 0 && !isHome && !isHidden && !isBusy && (
        <Banner
          tone="info"
          icon={Clock}
          title={t('recovery.title')}
          text={t('recovery.elsewhere')}
          onClose={hideOffer}
          actions={<Button onPress={() => openWorkspace('home')}>{t('recovery.show')}</Button>}
        />
      )}
    </>
  );
}

/**
 * The list with a way back for each document.
 *
 * @param {object} props
 * @param {KeptWork[]} props.offers The work, the newest first.
 * @returns {import('react').JSX.Element} The banner.
 */
function Offers({ offers }) {
  const { t, i18n } = useTranslation();
  const { isBusy, failed } = useRecoveryStore();
  const [isAsking, setIsAsking] = useState(false);
  const isOne = offers.length === 1;
  const reason = isBusy ? t('recovery.busy') : undefined;
  const list = new Intl.ListFormat(i18n.language);
  return (
    <section
      data-region
      tabIndex={-1}
      aria-labelledby="recovery-title"
      className="flex max-h-1/2 shrink-0 gap-3 overflow-y-auto border-b border-l-4 border-info-base bg-info-soft py-3 pr-6 pl-4"
    >
      <Clock size={20} aria-hidden="true" className="mt-1 shrink-0 text-info-base" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pb-3">
          <div role="status" className="min-w-60 flex-1">
            <h2 id="recovery-title" className="font-semibold">
              {t('recovery.title')}
            </h2>
            <p>{t('recovery.text')}</p>
          </div>
          <LinkButton unavailableReason={reason} onPress={() => setIsAsking(true)}>
            {t(isOne ? 'recovery.discard' : 'recovery.discardAll')}
          </LinkButton>
          <Button
            look="primary"
            unavailableReason={reason}
            onPress={() => void restore(offers.map(({ number }) => number))}
          >
            {t(
              isOne
                ? 'recovery.restore'
                : offers.length === 2
                  ? 'recovery.restoreBoth'
                  : 'recovery.restoreAll',
            )}
          </Button>
        </div>
        <p role="alert" className="font-semibold text-danger-base">
          {failed.length > 0 && t('recovery.failed', { names: list.format(failed) })}
        </p>
        <ul aria-label={t('recovery.list')}>
          {offers.map(({ number, name, summary, keptAt }) => (
            <li
              key={number}
              className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line-divider py-2.5"
            >
              <span className="flex w-60 min-w-0 items-center gap-2.5 font-semibold">
                <FileText size={16} aria-hidden="true" className="shrink-0 text-secondary" />
                <span className="truncate" title={name}>
                  {name}
                </span>
              </span>
              <span className="w-54">{describeSummary(t, i18n.language, summary)}</span>
              <span className="flex-1 text-secondary">
                {describeTime(t, t('app.dateLocale'), new Date(keptAt), new Date())}
              </span>
              {!isOne && (
                <LinkButton
                  about={name}
                  unavailableReason={reason}
                  onPress={() => void restore([number])}
                >
                  {t('recovery.restore')}
                </LinkButton>
              )}
            </li>
          ))}
        </ul>
      </div>
      <Discard isOpen={isAsking} offers={offers} onClose={() => setIsAsking(false)} />
    </section>
  );
}

/**
 * Asks before the work is thrown away.
 *
 * @param {object} props
 * @param {boolean} props.isOpen Whether it is shown.
 * @param {KeptWork[]} props.offers The work.
 * @param {() => void} props.onClose Called when it is over.
 * @returns {import('react').JSX.Element} The dialog.
 */
function Discard({ isOpen, offers, onClose }) {
  const { t, i18n } = useTranslation();
  const [hasFailed, setHasFailed] = useState(false);
  const close = () => {
    setHasFailed(false);
    onClose();
  };
  const discard = async () => {
    if (await discardAll()) close();
    else setHasFailed(true);
  };
  const names = new Intl.ListFormat(i18n.language).format(offers.map(({ name }) => name));
  return (
    <Dialog
      isOpen={isOpen}
      onClose={close}
      title={t('recovery.discardTitle')}
      actions={
        <>
          <Button autoFocus onPress={close}>
            {t('control.cancel')}
          </Button>
          <Button look="danger" onPress={discard}>
            {t('recovery.confirm')}
          </Button>
        </>
      }
    >
      <p className="break-words">{t('recovery.discardText', { names })}</p>
      <p role="alert" className="mt-2 font-semibold text-danger-base">
        {hasFailed && t('recovery.discardFailed')}
      </p>
    </Dialog>
  );
}
