/**
 * @file Every row of Settings: where it is, what it says and its control. The page and its search
 * both read this list.
 */
import { useTranslation } from 'react-i18next';
import { COMMANDS } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { usePlatform } from '../../app/platform.js';
import { SegmentedChoice, Switch } from '../../components/common/Choice.jsx';
import { Select } from '../../components/common/Field.jsx';
import { Shortcut } from '../../components/common/Shortcut.jsx';
import { CommentName } from './CommentName.jsx';
import { ClearHistory } from './ClearHistory.jsx';
import { DefaultAppButton } from './DefaultAppButton.jsx';
import { PrintControl, printChoices } from './PrintSettings.jsx';
import { ThemeChoice } from './ThemePicture.jsx';
import { LANGUAGES } from '../../services/native/recognition.js';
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

  /**
   * @param {'spacing' | 'pageArea' | 'firstZoom' | 'firstLayout'} id The setting.
   * @param {SettingRow['section']} section Where it is.
   * @param {Record<string, string>} words What each choice is called, in the order of the list.
   * @param {boolean} [isSegmented] Whether the choices stand side by side.
   * @returns {SettingRow} A row with a choice.
   */
  const choiceRow = (id, section, words, isSegmented) => {
    const Control = isSegmented ? SegmentedChoice : Select;
    return {
      id,
      section,
      name: t(`settings.${id}.name`),
      text: t(`settings.${id}.text`),
      control: (
        <Control
          name={t(`settings.${id}.name`)}
          descriptionId={`${id}-text`}
          options={Object.entries(words).map(([value, label]) => ({ value, label }))}
          value={settings[id]}
          onChange={(value) => void changeSettings({ [id]: value })}
        />
      ),
    };
  };

  /**
   * @param {'reduceMotion' | 'continueReading' | 'showLinks' | 'askLinks' | 'rememberFiles' | 'showPreviews' | 'keepUnsaved' | 'checkUpdates' | 'betaUpdates'} id The setting.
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
      id: 'defaultApp',
      section: 'general',
      name: t('settings.defaultApp.name'),
      text: t(`settings.defaultApp.${os}`),
      control: os === 'windows' && <DefaultAppButton />,
    },
    {
      id: 'theme',
      section: 'appearance',
      name: t('settings.theme.name'),
      text: t('settings.theme.text'),
      isWide: true,
      control: <ThemeChoice />,
    },
    choiceRow(
      'spacing',
      'appearance',
      {
        comfortable: t('settings.spacing.comfortable'),
        compact: t('settings.spacing.compact'),
      },
      true,
    ),
    choiceRow('pageArea', 'appearance', {
      theme: t('settings.pageArea.theme'),
      light: t('settings.theme.light'),
      dark: t('settings.theme.dark'),
    }),
    switchRow('reduceMotion', 'appearance'),
    choiceRow('firstZoom', 'reading', {
      auto: t('settings.firstZoom.auto'),
      'page-width': view('fitWidth').name,
      'page-fit': view('fitPage').name,
      actual: view('actualSize').name,
    }),
    choiceRow('firstLayout', 'reading', {
      single: view('singlePage').name,
      continuous: view('continuous').name,
      two: view('twoPages').name,
    }),
    {
      ...switchRow('continueReading', 'reading'),
      text: t(`settings.continueReading.${settings.rememberFiles ? 'text' : 'needsFiles'}`),
    },
    switchRow('showLinks', 'reading'),
    {
      id: 'commentName',
      section: 'editing',
      name: t('settings.commentName.name'),
      text: t(accountName ? 'settings.commentName.text' : 'settings.commentName.textNobody', {
        name: accountName,
      }),
      control: <CommentName />,
    },
    ...LANGUAGES.map((language) => ({
      id: `ocr-${language}`,
      section: /** @type {const} */ ('ocr'),
      name: t(`recognise.language.${language}`),
      text: t(`settings.ocr.${language}`),
      control: <Value>{t('settings.ocr.included')}</Value>,
    })),
    ...(os === 'windows'
      ? []
      : [
          {
            id: 'print-system',
            section: /** @type {const} */ ('print'),
            name: t('settings.print.system.name'),
            text: t('settings.print.system.text'),
            control: <Value>{t('settings.print.system.value')}</Value>,
          },
        ]),
    ...printChoices(os === 'windows').map((id) => ({
      id: `print-${id}`,
      section: /** @type {const} */ ('print'),
      name: t(`settings.print.${id}.name`),
      text: t(`settings.print.${id}.text`),
      control: <PrintControl id={id} />,
    })),
    {
      id: 'network',
      section: 'privacy',
      name: t('settings.network.name'),
      text: t('settings.network.text'),
      control: (
        <Switch
          name={t('settings.network.name')}
          descriptionId="network-text"
          isOn={settings.checkUpdates === true}
          onChange={(isOn) => void setAutomatic(isOn)}
        />
      ),
    },
    {
      id: 'log',
      section: 'privacy',
      name: t('settings.log.name'),
      text: t('settings.log.text'),
      control: <Value>{t('settings.log.value')}</Value>,
    },
    switchRow('askLinks', 'privacy'),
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
    const { name, keys } = view(id);
    if (keys) {
      rows.push({
        id: `shortcut-${id}`,
        section: 'shortcuts',
        name,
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
