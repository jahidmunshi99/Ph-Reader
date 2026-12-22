/**
 * @file The About dialog (S22). It says plainly that the app is not signed or notarized.
 */
import { useTranslation } from 'react-i18next';
import logo from '../../assets/logo.svg';
import { usePlatform } from '../../app/platform.js';
import { Button } from '../../components/common/Button.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { showDialog, useWindowStore } from '../../stores/window-store.js';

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
          <p className="font-semibold">{t('about.testBuild')}</p>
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
    </Dialog>
  );
}
