/**
 * @file The pictures of the themes, for Settings (S20) and the welcome card (S02).
 */
import { useTranslation } from 'react-i18next';
import { usePlatform } from '../../app/platform.js';
import { RadioGroup } from '../../components/common/Choice.jsx';
import { changeSettings, useSettingsStore } from '../../stores/settings-store.js';
import { classNames } from '../../utils/class-names.js';

/**
 * The choice of the theme, with a picture of each. It is used at once.
 *
 * @param {object} props
 * @param {boolean} [props.isSmall] Whether the pictures are smaller, for half of a card.
 * @returns {import('react').JSX.Element} The choice.
 */
export function ThemeChoice({ isSmall }) {
  const { t } = useTranslation();
  const { os } = usePlatform();
  const theme = useSettingsStore((state) => state.settings.theme);
  const options = /** @type {const} */ (['system', 'light', 'dark']).map((value) => ({
    value,
    label: t(`settings.theme.${value}`, { os: t(`os.${os}`) }),
  }));
  return (
    <RadioGroup
      name={t('settings.theme.name')}
      isNameHidden
      options={options}
      value={theme}
      onChange={(next) => void changeSettings({ theme: next })}
      renderPicture={(shown) => <ThemePicture theme={shown} isSmall={isSmall} />}
      className={classNames('flex flex-wrap', isSmall ? 'gap-2' : 'gap-3')}
    />
  );
}

/**
 * A small window in a theme, drawn with that theme's own colours.
 *
 * @param {object} props
 * @param {'system' | 'light' | 'dark'} props.theme Which theme; `system` shows both.
 * @param {boolean} [props.isSmall] Whether it is smaller.
 * @returns {import('react').JSX.Element} The picture.
 */
function ThemePicture({ theme, isSmall }) {
  const halves = theme === 'system' ? /** @type {const} */ (['light', 'dark']) : [theme];
  return (
    <span className={classNames('flex', isSmall ? 'h-18 w-32' : 'h-23 w-44')}>
      {halves.map((half) => (
        <span key={half} data-theme={half} className="flex flex-1 flex-col bg-surface-canvas">
          <span className="h-2.5 bg-surface-raised" />
          <span className="mx-auto mt-2 flex w-1/2 flex-1 flex-col gap-1 bg-page-paper p-2">
            <span className="h-0.5 bg-line-control" />
            <span className="h-0.5 bg-line-control" />
            <span className="h-0.5 w-2/3 bg-line-control" />
          </span>
        </span>
      ))}
    </span>
  );
}
