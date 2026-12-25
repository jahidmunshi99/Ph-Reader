/**
 * @file Every row of Settings: where it is, what it says and its control. The page and its search
 * both read this list.
 */
import { useTranslation } from 'react-i18next';
import { COMMANDS } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { usePlatform } from '../../app/platform.js';
import { RadioGroup, Switch } from '../../components/common/Choice.jsx';
import { Shortcut } from '../../components/common/Shortcut.jsx';
import { CommentName } from './CommentName.jsx';
import { ClearHistory } from './ClearHistory.jsx';
import { changeSettings, useSettingsStore } from '../../stores/settings-store.js';
import { setAutomatic, setBeta } from '../../stores/updates-store.js';

/**
 * @typedef {object} SettingRow
 * @property {string} id Unique id.
 * @property {import('./sections.js').SectionId} section Where it is.
 * @property {string} name Its name.
 * @property {string} [text] What it does.
 * @property {import('react').ReactNode} control Its control or value.
 * @property {boolean} [isWide] The control stands below the name, over the whole width.
 */

/**
 * Lists the rows in the order of the page.
 *
 * @returns {SettingRow[]} The rows.
 */
export function useSettingRows() {
  const { t } = useTranslation();
  const { os } = usePlatform();
  const view = useCommandView();
  const { settings, dataFolder, logFile, accountName } = useSettingsStore();
  const themes = /** @type {const} */ (['system', 'light', 'dark']).map((value) => ({
    value,
    label: t(`settings.theme.${value}`, { os: t(`os.${os}`) }),
  }));

  /**
   * @param {'reduceMotion' | 'rememberFiles' | 'showPreviews' | 'keepUnsaved' | 'checkUpdates' | 'betaUpdates'} id The setting.
   * @param {SettingRow['section']} section Where it is.
   * @param {(isOn: boolean) => unknown} [onChange] What it does. Without it: saves the setting.
   * @returns {SettingRow} A row with a switch.
   */
  const switchRow = (id, section, onChange = (isOn) => changeSettings({ [id]: isOn })) => ({
    id,
    section,
    name: t(`settings.${id}.name`),
    text: t(`settings.${id}.text`),
    control: (
      <Switch
        name={t(`settings.${id}.name`)}
        descriptionId={`${id}-text`}
        isOn={settings[id] === true}
        onChange={(isOn) => void onChange(isOn)}
      />
    ),
  });

  /** @type {SettingRow[]} */
  const rows = [
    {
      id: 'theme',
      section: 'appearance',
      name: t('settings.theme.name'),
      text: t('settings.theme.text'),
      isWide: true,
      control: (
        <RadioGroup
          name={t('settings.theme.name')}
          isNameHidden
          options={themes}
          value={settings.theme}
          onChange={(theme) => void changeSettings({ theme })}
          renderPicture={(theme) => <ThemePicture theme={theme} />}
          className="flex flex-wrap gap-3"
        />
      ),
    },
    switchRow('reduceMotion', 'appearance'),
    {
      id: 'commentName',
      section: 'editing',
      name: t('settings.commentName.name'),
      text: t(accountName ? 'settings.commentName.text' : 'settings.commentName.textNobody', {
        name: accountName,
      }),
      control: <CommentName />,
    },
    {
      id: 'network',
      section: 'privacy',
      name: t('settings.network.name'),
      text: t('settings.network.text'),
      control: (
        <Value>
          {t(settings.checkUpdates ? 'settings.network.daily' : 'settings.network.asked')}
        </Value>
      ),
    },
    {
      id: 'log',
      section: 'privacy',
      name: t('settings.log.name'),
      text: t('settings.log.text'),
      control: <Value>{t('settings.log.value')}</Value>,
    },
    {
      id: 'links',
      section: 'privacy',
      name: t('settings.links.name'),
      text: t('settings.links.text'),
      control: <Value>{t('settings.links.value')}</Value>,
    },
    switchRow('rememberFiles', 'privacy'),
    {
      id: 'history',
      section: 'privacy',
      name: t('settings.history.name'),
      text: t('settings.history.text'),
      control: <ClearHistory />,
    },
    switchRow('keepUnsaved', 'storage'),
    switchRow('showPreviews', 'storage'),
    switchRow('checkUpdates', 'updates', setAutomatic),
    switchRow('betaUpdates', 'updates', setBeta),
  ];
  for (const { id } of COMMANDS) {
    const { name, keys, reason } = view(id);
    const isBuilt = Boolean(COMMANDS.find((command) => command.id === id)?.run);
    if (keys) {
      rows.push({
        id: `shortcut-${id}`,
        section: 'shortcuts',
        name,
        text: isBuilt ? undefined : reason,
        control: <Shortcut keys={keys} />,
      });
    }
  }
  for (const [id, path] of Object.entries({ dataFolder, logFile })) {
    rows.push({
      id,
      section: 'advanced',
      name: t(`settings.${id}`),
      isWide: true,
      control: <Path>{path ?? t('settings.unknown')}</Path>,
    });
  }
  return rows;
}

/**
 * A fact that cannot be changed.
 *
 * @param {object} props
 * @param {string} props.children The fact.
 * @returns {import('react').JSX.Element} The text.
 */
function Value({ children }) {
  return <span className="font-semibold text-secondary">{children}</span>;
}

/**
 * A place on the disk, which can be selected and copied.
 *
 * @param {object} props
 * @param {string} props.children The path.
 * @returns {import('react').JSX.Element} The text.
 */
function Path({ children }) {
  return <span className="text-small break-all text-secondary select-text">{children}</span>;
}

/**
 * A small window in a theme, drawn with that theme's own colours.
 *
 * @param {object} props
 * @param {'system' | 'light' | 'dark'} props.theme Which theme; `system` shows both.
 * @returns {import('react').JSX.Element} The picture.
 */
function ThemePicture({ theme }) {
  const halves = theme === 'system' ? /** @type {const} */ (['light', 'dark']) : [theme];
  return (
    <span className="flex h-23 w-44">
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
