/**
 * @file The main window (S01): title bar, menu bar, tabs, rail, content and one right panel.
 */
import { useEffect } from 'react';
import { I18nProvider, TabPanel } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { Banner } from '../components/common/Message.jsx';
import { CommandPalette } from '../components/layout/CommandPalette.jsx';
import { MenuBar } from '../components/layout/MenuBar.jsx';
import { Rail } from '../components/layout/Rail.jsx';
import { TabBar, WindowTabs } from '../components/layout/TabBar.jsx';
import { CommandSearch, TitleBar } from '../components/layout/TitleBar.jsx';
import { AboutDialog } from '../features/help/AboutDialog.jsx';
import { Home } from '../features/home/Home.jsx';
import { JobsPanel } from '../features/jobs/JobsPanel.jsx';
import { SettingsProblem } from '../features/problems/SettingsProblem.jsx';
import { SettingsScreen } from '../features/settings/SettingsScreen.jsx';
import { EmptyWorkspace } from '../features/workspaces/EmptyWorkspace.jsx';
import { useRegionKeys } from '../hooks/use-region-keys.js';
import { useReducedMotion, useTheme } from '../hooks/use-theme.js';
import { setWindowTitle } from '../services/native/window.js';
import { useSettingsStore } from '../stores/settings-store.js';
import { useWindowStore } from '../stores/window-store.js';
import { useCommandView } from './commands/use-command.js';
import { useShortcuts } from './commands/use-shortcuts.js';
import { useSystemMenu } from './commands/use-system-menu.js';
import { usePlatform } from './platform.js';

/**
 * Draws the app.
 *
 * @returns {import('react').JSX.Element} The whole window.
 */
export function App() {
  const { t, i18n } = useTranslation();
  const { os, errorCode } = usePlatform();
  const view = useCommandView();
  const tab = useWindowStore((state) => state.tab);
  const workspace = useWindowStore((state) => state.workspace);
  const panel = useWindowStore((state) => state.panel);
  const place = view(tab === 'settings' ? 'settings' : `workspace.${workspace}`).name;
  const title = t('app.title', { view: place });

  const settings = useSettingsStore((state) => state.settings);

  useTheme(settings.theme);
  useReducedMotion(settings.reduceMotion);
  useShortcuts();
  useSystemMenu();
  useRegionKeys();
  useEffect(() => void setWindowTitle(title), [title]);

  return (
    <I18nProvider locale={i18n.language}>
      <WindowTabs>
        <header>
          <div className="on-rail">
            <TitleBar title={title} />
            {os !== 'macos' && (
              <div data-region className="flex h-7 shrink-0 items-center justify-between pl-1.5">
                <MenuBar />
                <CommandSearch />
              </div>
            )}
          </div>
          <div data-region>
            <TabBar />
          </div>
        </header>
        <div className="flex min-h-0 flex-1">
          <div data-region className="flex">
            <Rail />
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            {errorCode && (
              <Banner
                tone="danger"
                title={t('window.nativeProblem')}
                text={t(`error.${errorCode}`)}
              />
            )}
            <SettingsProblem />
            <main
              data-region
              tabIndex={-1}
              aria-label={place}
              className="min-h-0 flex-1 overflow-y-auto outline-none"
            >
              <TabPanel key={tab} id={tab} className="h-full outline-none">
                {tab === 'settings' && <SettingsScreen />}
                {tab !== 'settings' && workspace === 'home' && <Home />}
                {tab !== 'settings' && workspace !== 'home' && (
                  <EmptyWorkspace workspace={workspace} />
                )}
              </TabPanel>
            </main>
          </div>
          {panel === 'jobs' && <JobsPanel />}
        </div>
        <p role="status" className="sr-only">
          {t('window.shown', { name: place })}
        </p>
      </WindowTabs>
      <CommandPalette />
      <AboutDialog />
    </I18nProvider>
  );
}
