/**
 * @file The tabs: Home first, then Settings when it is open. Documents get their tabs here later.
 * `WindowTabs` goes around the whole window, because the content of a tab is not next to its name.
 */
import { Home, Plus, Settings, X } from 'lucide-react';
import { Tab, TabList, Tabs } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import {
  closeSettings,
  openSettings,
  openWorkspace,
  useWindowStore,
} from '../../stores/window-store.js';
import { classNames } from '../../utils/class-names.js';
import { IconButton } from '../common/Button.jsx';

const TAB =
  'focus-ring flex h-full items-center gap-2 border-t-3 border-transparent px-3.5 outline-offset-[-3px] ' +
  'data-hovered:bg-surface-hover data-selected:border-accent-base data-selected:bg-surface-raised data-selected:font-semibold';

/**
 * Connects the tabs with the content of the active one, which must be in a `TabPanel`.
 *
 * @param {object} props
 * @param {import('react').ReactNode} props.children The window.
 * @returns {import('react').JSX.Element} The window with working tabs.
 */
export function WindowTabs({ children }) {
  const tab = useWindowStore((state) => state.tab);
  const workspace = useWindowStore((state) => state.workspace);
  return (
    <Tabs
      selectedKey={tab}
      onSelectionChange={(key) => {
        if (key === 'settings') openSettings();
        else openWorkspace(tab === 'settings' ? workspace : 'home');
      }}
      keyboardActivation="manual"
      className="flex h-screen flex-col overflow-hidden"
    >
      {children}
    </Tabs>
  );
}

/**
 * Draws the names of the tabs.
 *
 * @returns {import('react').JSX.Element} The tab bar.
 */
export function TabBar() {
  const { t } = useTranslation();
  const view = useCommandView();
  const isSettingsOpen = useWindowStore((state) => state.isSettingsOpen);
  const settings = view('settings').name;
  return (
    <div className="flex h-8.5 shrink-0 items-center gap-1 border-b border-line-divider pl-2">
      <TabList aria-label={t('window.tabs')} className="flex h-full">
        <Tab id="workspace" aria-label={view('workspace.home').name} className={TAB}>
          <Home size={16} aria-hidden="true" />
        </Tab>
        {isSettingsOpen && (
          <Tab id="settings" className={classNames(TAB, 'pr-2')}>
            <Settings size={16} aria-hidden="true" />
            {settings}
            {/* For the mouse only: with the keyboard it is Ctrl+W, which the File menu shows. */}
            <span
              aria-hidden="true"
              data-testid="close-settings"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={closeSettings}
              className="grid size-6 place-content-center rounded-control hover:bg-surface-hover"
            >
              <X size={14} />
            </span>
          </Tab>
        )}
      </TabList>
      <IconButton
        name={t('window.newTab')}
        icon={Plus}
        shortcut={view('open').keys}
        unavailableReason={view('open').reason}
        onPress={() => runCommand('open')}
      />
    </div>
  );
}
