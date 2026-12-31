/**
 * @file The main window (S01): title bar, menu bar, tabs, content and one right panel.
 */
import { useEffect } from 'react';
import { I18nProvider } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { Banner } from '../components/common/Message.jsx';
import { CommandPalette } from '../components/layout/CommandPalette.jsx';
import { MenuBar } from '../components/layout/MenuBar.jsx';
import { QuestionDialog } from '../components/layout/QuestionDialog.jsx';
import { TabBar } from '../components/layout/TabBar.jsx';
import { CommandSearch, TitleBar } from '../components/layout/TitleBar.jsx';
import { AboutDialog } from '../features/help/AboutDialog.jsx';
import { HelpDialog } from '../features/help/HelpDialog.jsx';
import { LicencesDialog } from '../features/help/LicencesDialog.jsx';
import { PROJECT_LINKS } from '../features/help/links.js';
import { LinkDialog } from '../features/reader/LinkDialog.jsx';
import { ConvertDialogs } from '../features/convert/ConvertDialogs.jsx';
import { ExportNote } from '../features/convert/ExportNote.jsx';
import { ClearFormDialog } from '../features/forms/ClearFormDialog.jsx';
import { Home } from '../features/home/Home.jsx';
import { useIsFirstRun, WelcomeCard } from '../features/home/WelcomeCard.jsx';
import { JobsPanel } from '../features/jobs/JobsPanel.jsx';
import { RecoveredWork } from '../features/problems/RecoveredWork.jsx';
import { UpdateNotice } from '../features/updates/UpdateNotice.jsx';
import { SettingsProblem } from '../features/problems/SettingsProblem.jsx';
import { OrganizeDialogs } from '../features/organize/OrganizeDialogs.jsx';
import { RecogniseDialog } from '../features/recognise/RecogniseDialog.jsx';
import { ProtectDialogs } from '../features/protect/ProtectDialogs.jsx';
import { FailedFiles } from '../features/reader/FailedFiles.jsx';
import { Reader } from '../features/reader/Reader.jsx';
import { UpdateDialog } from '../features/updates/UpdateDialog.jsx';
import { SettingsScreen } from '../features/settings/SettingsScreen.jsx';
import { ToolsScreen } from '../features/tools/ToolsScreen.jsx';
import { EmptyWorkspace } from '../features/workspaces/EmptyWorkspace.jsx';
import { useRegionKeys } from '../hooks/use-region-keys.js';
import { useReducedMotion, useSpacing, useTheme } from '../hooks/use-theme.js';
import { setWindowTitle, watchClosing } from '../services/native/window.js';
import { watchDroppedDocuments, watchHandedDocuments } from '../services/native/documents.js';
import { activeDocument, addDocuments, useDocumentsStore } from '../stores/documents-store.js';
import { mustSettle, settleAll } from '../stores/saving.js';
import { useSettingsStore } from '../stores/settings-store.js';
import { showDialog, useWindowStore } from '../stores/window-store.js';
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
  const dialog = useWindowStore((state) => state.dialog);
  const place = {
    workspace: view(`workspace.${workspace}`).name,
    tools: t('tools.title'),
    settings: view('settings').name,
  }[tab];
  const active = useDocumentsStore(activeDocument);
  const document = tab === 'workspace' && workspace !== 'home' ? active : null;
  const name = document?.name ?? place;
  const title = t('app.title', { view: name, app: t('app.name') });

  const settings = useSettingsStore((state) => state.settings);
  const isFirstRun = useIsFirstRun();

  useTheme(settings.theme);
  useReducedMotion(settings.reduceMotion);
  useSpacing(settings.spacing);
  useShortcuts();
  useSystemMenu();
  useRegionKeys();
  useEffect(() => void setWindowTitle(title), [title]);
  useEffect(() => watchDroppedDocuments(addDocuments), []);
  useEffect(() => watchHandedDocuments(addDocuments), []);
  useEffect(() => watchClosing(mustSettle, settleAll), []);

  return (
    <I18nProvider locale={i18n.language}>
      <div className="flex h-screen flex-col overflow-hidden">
        <header className="on-rail">
          <TitleBar name={name} />
          {os !== 'macos' && (
            <div
              data-region
              className="flex h-9.5 shrink-0 items-center justify-between pb-2.5 pl-1.5"
            >
              <MenuBar />
              <CommandSearch />
            </div>
          )}
        </header>
        <TabBar />
        {errorCode && (
          <Banner tone="danger" title={t('window.nativeProblem')} text={t(`error.${errorCode}`)} />
        )}
        <SettingsProblem />
        <UpdateNotice />
        <FailedFiles />
        <ExportNote />
        <RecoveredWork isHome={tab === 'workspace' && workspace === 'home'} />
        <div className="flex min-h-0 flex-1">
          {/* A workspace has parts of its own for F6. */}
          <main
            data-region={tab === 'workspace' && workspace !== 'home' ? undefined : true}
            tabIndex={-1}
            aria-label={place}
            className="relative min-w-0 flex-1 overflow-y-auto outline-none"
          >
            {tab === 'settings' && <SettingsScreen />}
            {tab === 'tools' && <ToolsScreen />}
            {tab === 'workspace' &&
              workspace === 'home' &&
              (isFirstRun ? <WelcomeCard /> : <Home />)}
            {tab === 'workspace' && workspace !== 'home' && !document && (
              <EmptyWorkspace workspace={workspace} />
            )}
            {document && <Reader document={document} workspace={workspace} />}
          </main>
          {panel === 'jobs' && <JobsPanel />}
        </div>
        <p role="status" className="sr-only">
          {t('window.shown', { name: document ? `${place}, ${document.name}` : place })}
        </p>
      </div>
      <CommandPalette />
      <QuestionDialog />
      <AboutDialog />
      <OrganizeDialogs />
      <ProtectDialogs />
      <ClearFormDialog />
      <RecogniseDialog />
      <ConvertDialogs />
      <UpdateDialog />
      {dialog === 'help' && <HelpDialog />}
      {dialog === 'licences' && <LicencesDialog />}
      {(dialog === 'sourceCode' || dialog === 'reportProblem') && (
        <LinkDialog
          url={PROJECT_LINKS[dialog]}
          text={t(`about.${dialog}Text`)}
          onClose={() => showDialog(null)}
        />
      )}
    </I18nProvider>
  );
}
