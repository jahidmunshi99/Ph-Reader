/**
 * @file The About dialog (S22). It says plainly that the app is not signed or notarized.
 */
import { useTranslation } from 'react-i18next';
import logo from '../../assets/logo.svg';
import { usePlatform } from '../../app/platform.js';
import { Button, LinkButton } from '../../components/common/Button.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { openSettings, showDialog, useWindowStore } from '../../stores/window-store.js';

/**
 * Draws the dialog when it is open.
 *
 * @returns {import('react').JSX.Element} The dialog.
 */
export function AboutDialog() {
  const { t } = useTranslation();
  const { os, info } = usePlatform();
  const isOpen = useWindowStore((state) => state.dialog === 'about');
  const close = () => showDialog(null);
  const rows = [
    { name: t('about.version'), value: info?.version ?? t('about.unknown') },
    {
      name: t('about.system'),
      value: t('about.systemValue', { os: t(`os.${os}`), arch: info?.arch ?? t('about.unknown') }),
    },
    {
      name: t('about.signing'),
      value: os === 'macos' ? t('about.signingMac') : t('about.signingWindows'),
    },
    { name: t('about.licence'), value: t('about.licenceValue') },
    { name: t('about.copyright'), value: t('about.copyrightValue') },
  ];
  return (
    <Dialog
      isOpen={isOpen}
      onClose={close}
      title={t('about.title')}
      actions={
        <Button look="primary" onPress={close}>
          {t('control.close')}
        </Button>
      }
    >
      <div className="flex items-center gap-4">
        <img src={logo} alt="" className="size-16" />
        <div>
          <p>{t('about.tagline')}</p>
          <p className="font-semibold">{t('about.preview')}</p>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
        {rows.map(({ name, value }) => (
          <div key={name} className="contents">
            <dt className="text-secondary">{name}</dt>
            <dd className="select-text">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1">
        <LinkButton onPress={() => showDialog('sourceCode')}>{t('about.sourceCode')}</LinkButton>
        <LinkButton onPress={() => showDialog('licences')}>
          {t('commands:name.licences')}
        </LinkButton>
        <LinkButton
          onPress={() => {
            close();
            openSettings('privacy');
          }}
        >
          {t('about.privacy')}
        </LinkButton>
      </div>
    </Dialog>
  );
}
