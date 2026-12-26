/**
 * @file The first start (S02): one card in place of Home, with the look, the question about looking for
 * updates and the way to become the app for PDF files. It stays until that question is answered; files
 * can be opened without it.
 */
import { ChevronDown, ChevronRight, Download, Shield, X } from 'lucide-react';
import { useId, useState } from 'react';
import { Button as AriaButton } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { usePlatform } from '../../app/platform.js';
import logo from '../../assets/logo.svg';
import { Button, IconButton } from '../../components/common/Button.jsx';
import { Checkbox } from '../../components/common/Choice.jsx';
import { useSettingsStore } from '../../stores/settings-store.js';
import { setAutomatic } from '../../stores/updates-store.js';
import { DefaultAppButton } from '../settings/DefaultAppButton.jsx';
import { ThemeChoice } from '../settings/ThemePicture.jsx';

/**
 * Tells if the question about updates was never answered. Without a native side, or when the settings
 * could not be read, nothing is asked, because the answer may be there.
 *
 * @returns {boolean} Whether the card is shown in place of Home.
 */
export function useIsFirstRun() {
  const { info } = usePlatform();
  return useSettingsStore(
    ({ settings, problem }) =>
      info !== null && settings.checkUpdates === null && problem !== 'NOT_LOADED',
  );
}

/**
 * Draws the card. Closing it is the same as Start: what is shown counts.
 *
 * @returns {import('react').JSX.Element} The card.
 */
export function WelcomeCard() {
  const { t } = useTranslation();
  const { os } = usePlatform();
  const [isAutomatic, setIsAutomatic] = useState(false);
  const start = () => void setAutomatic(isAutomatic);
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-5 py-4 compact:px-10">
      <section
        aria-labelledby="welcome"
        className="flex min-h-0 w-full max-w-245 flex-col rounded-card border border-line-divider bg-surface-raised shadow-popover"
      >
        <header className="flex shrink-0 items-center gap-4 px-8 pt-6 pb-5">
          <img src={logo} alt="" className="size-11" />
          <div className="flex-1">
            <h1 id="welcome" className="text-title-l font-bold">
              {t('home.welcome')}
            </h1>
            <p className="text-secondary">{t('welcome.intro')}</p>
          </div>
          <IconButton name={t('control.close')} icon={X} onPress={start} />
        </header>
        <div className="mx-8 grid min-h-0 gap-x-12 gap-y-6 overflow-y-auto border-y border-line-divider px-1 py-5 compact:grid-cols-2">
          <Part title={t('settings.section.appearance')}>
            <ThemeChoice isSmall />
          </Part>
          <div className="flex flex-col gap-6">
            <Part title={t('about.privacy')}>
              <p className="flex gap-2.5">
                <Shield size={18} aria-hidden="true" className="shrink-0 text-success-base" />
                {t('welcome.staysHere')}
              </p>
              <UpdateQuestion isAutomatic={isAutomatic} onChange={setIsAutomatic} />
            </Part>
            <Part title={t('settings.defaultApp.name')}>
              <p className="text-secondary">{t(`settings.defaultApp.${os}`)}</p>
              {os === 'windows' && <DefaultAppButton />}
            </Part>
          </div>
        </div>
        <footer className="flex shrink-0 items-center justify-between gap-4 px-8 py-3.5">
          <p className="text-secondary">{t('welcome.later')}</p>
          <Button look="primary" size="main" className="min-w-35" onPress={start}>
            {t('welcome.start')}
          </Button>
        </footer>
      </section>
      <p className="flex w-full max-w-245 shrink-0 items-center justify-center gap-2.5 rounded-card border border-dashed border-line-control py-3 text-secondary [@media(height<40rem)]:hidden">
        <Download size={16} aria-hidden="true" />
        {t('welcome.drop')}
      </p>
    </div>
  );
}

/**
 * A part of the card with its heading.
 *
 * @param {object} props
 * @param {string} props.title The heading.
 * @param {import('react').ReactNode} props.children What is below it.
 * @returns {import('react').JSX.Element} The part.
 */
function Part({ title, children }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col items-start gap-2.5">
      <h2 id={id} className="text-title-s font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * The question about looking for updates, never answered in advance, with what is sent for it.
 *
 * @param {object} props
 * @param {boolean} props.isAutomatic The answer so far.
 * @param {(isAutomatic: boolean) => void} props.onChange Called with another answer.
 * @returns {import('react').JSX.Element} The question.
 */
function UpdateQuestion({ isAutomatic, onChange }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const id = useId();
  const Sign = isOpen ? ChevronDown : ChevronRight;
  return (
    <div className="w-full rounded-control border border-line-control px-3.5 py-3">
      <Checkbox isChecked={isAutomatic} onChange={onChange}>
        <span className="font-semibold">{t('welcome.updates')}</span>
      </Checkbox>
      <div className="pl-6">
        <p className="text-secondary">{t('welcome.updatesText')}</p>
        <AriaButton
          aria-expanded={isOpen}
          aria-controls={isOpen ? id : undefined}
          onPress={() => setIsOpen(!isOpen)}
          className="focus-ring mt-1 inline-flex min-h-6 items-center gap-1 rounded-key font-semibold text-accent-base underline-offset-4 data-hovered:underline"
        >
          <Sign size={14} aria-hidden="true" />
          {t('welcome.whatIsSent')}
        </AriaButton>
      </div>
      {isOpen && (
        <dl
          id={id}
          className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-t border-line-divider pt-2.5"
        >
          {
            /** @type {const} */ (['contacts', 'sends', 'neverSends']).map((fact) => (
              <div key={fact} className="contents">
                <dt className="font-semibold">{t(`welcome.${fact}.name`)}</dt>
                <dd className="text-secondary">{t(`welcome.${fact}.text`)}</dd>
              </div>
            ))
          }
        </dl>
      )}
    </div>
  );
}
