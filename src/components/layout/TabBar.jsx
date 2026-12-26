/**
 * @file The row above the content: Home and Tools, a tab for each document and for Settings, and at
 * the end Jobs and Settings. All of them are places to go to and not ARIA tabs: in a
 * workspace without a document none of them is the current one.
 */
import { Clock3, FileText, Plus, Settings, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Button, Toolbar } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { showDocument, useDocumentsStore } from '../../stores/documents-store.js';
import { hasChanges, useEditsStore } from '../../stores/edits-store.js';
import { isRunning, useExportStore } from '../../stores/export-store.js';
import { isOpenJob, useRecogniseStore } from '../../stores/recognise-store.js';
import { requestClose } from '../../stores/saving.js';
import {
  closeSettings,
  openSettings,
  openTools,
  openWorkspace,
  useWindowStore,
} from '../../stores/window-store.js';
import { classNames } from '../../utils/class-names.js';
import { IconButton } from '../common/Button.jsx';
import { IconToggle } from '../common/Choice.jsx';
import { CommandButton } from '../common/CommandButton.jsx';
import { Tooltip } from '../common/Tooltip.jsx';

/**
 * Draws the row.
 *
 * @returns {import('react').JSX.Element} The row.
 */
export function TabBar() {
  const { t } = useTranslation();
  const view = useCommandView();
  const isSettingsOpen = useWindowStore((state) => state.isSettingsOpen);
  const tab = useWindowStore((state) => state.tab);
  const workspace = useWindowStore((state) => state.workspace);
  const documents = useDocumentsStore((state) => state.documents);
  const activeId = useDocumentsStore((state) => state.activeId);
  const readings = useRecogniseStore((state) => state.jobs.filter(isOpenJob).length);
  const exports = useExportStore((state) => state.jobs.filter(isRunning).length);
  const jobs = readings + exports;
  // Drawn again when something changed.
  useEditsStore();
  const isDocumentShown = tab === 'workspace' && workspace !== 'home';
  return (
    <nav data-region aria-label={t('window.tabs')}>
      <Toolbar
        aria-label={t('window.tabs')}
        className="flex h-10 shrink-0 items-center gap-1 border-b border-line-divider bg-surface-strip px-1.5"
      >
        <Place
          name={view('workspace.home').name}
          shortcut={view('workspace.home').keys}
          isCurrent={tab === 'workspace' && workspace === 'home'}
          onShow={() => openWorkspace('home')}
        />
        <Place name={t('tools.title')} isCurrent={tab === 'tools'} onShow={openTools} />
        <span className="mx-1 h-5 shrink-0 border-l border-line-divider" />
        <div className="flex h-full min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none]">
          {documents.map(({ id, name }) => (
            <Tab
              key={id}
              name={name}
              icon={FileText}
              isCurrent={isDocumentShown && id === activeId}
              onShow={() => showDocument(id)}
              isUnsaved={hasChanges(id)}
              onClose={() => void requestClose(id)}
            />
          ))}
          {isSettingsOpen && (
            <Tab
              name={view('settings').name}
              icon={Settings}
              isCurrent={tab === 'settings'}
              onShow={() => openSettings()}
              onClose={closeSettings}
            />
          )}
        </div>
        <IconButton
          name={t('window.newTab')}
          icon={Plus}
          shortcut={view('open').keys}
          unavailableReason={view('open').reason}
          onPress={() => runCommand('open')}
        />
        <span className="ml-auto" />
        <span className="relative">
          <IconToggle
            name={
              jobs > 0
                ? t('jobs.count', { name: view('jobs').name, count: jobs })
                : view('jobs').name
            }
            icon={Clock3}
            isOn={Boolean(view('jobs').isCurrent)}
            onChange={() => runCommand('jobs')}
          />
          {jobs > 0 && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-content-center rounded-full bg-accent-base px-1 text-[0.625rem] leading-none font-bold text-on-accent"
            >
              {jobs}
            </span>
          )}
        </span>
        <CommandButton
          id="settings"
          icon={Settings}
          news={view('checkUpdates').note && view('checkUpdates').name.replace('…', '')}
        />
      </Toolbar>
    </nav>
  );
}

/**
 * Home or Tools, which are always there.
 *
 * @param {object} props
 * @param {string} props.name Its name.
 * @param {string} [props.shortcut] Keys that go there.
 * @param {boolean} props.isCurrent Whether it is shown now.
 * @param {() => void} props.onShow Goes to it.
 * @returns {import('react').JSX.Element} The button.
 */
function Place({ name, shortcut, isCurrent, onShow }) {
  const button = (
    <Button
      aria-current={isCurrent ? 'page' : undefined}
      onPress={onShow}
      className={classNames(
        'focus-ring state-overlay h-full shrink-0 border-y-3 border-t-transparent px-4 text-title-s outline-offset-[-3px]',
        isCurrent
          ? 'border-b-accent-base font-semibold text-accent-base'
          : 'border-b-transparent font-normal text-secondary',
      )}
    >
      {name}
    </Button>
  );
  return shortcut ? <Tooltip text={shortcut}>{button}</Tooltip> : button;
}

/**
 * One tab with its close button.
 *
 * @param {object} props
 * @param {string} props.name What is open.
 * @param {import('lucide-react').LucideIcon} props.icon Its sign.
 * @param {boolean} props.isCurrent Whether it is shown now.
 * @param {boolean} [props.isUnsaved] Whether it has changes that are not saved.
 * @param {() => void} props.onShow Goes to it.
 * @param {() => void} props.onClose Closes it.
 * @returns {import('react').JSX.Element} The tab.
 */
function Tab({ name, icon: Icon, isCurrent, isUnsaved, onShow, onClose }) {
  const { t } = useTranslation();
  const view = useCommandView();
  const element = useRef(/** @type {HTMLDivElement | null} */ (null));
  useEffect(() => {
    if (isCurrent) element.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [isCurrent]);
  return (
    <div
      ref={element}
      className={classNames(
        'flex h-full shrink-0 items-center border-x border-t-3 pr-1.5',
        isCurrent
          ? 'border-x-line-divider border-t-accent-base bg-surface-raised font-semibold'
          : 'border-transparent text-secondary',
      )}
    >
      <Button
        aria-current={isCurrent ? 'page' : undefined}
        onPress={onShow}
        className="focus-ring state-overlay flex h-full items-center gap-2 px-3.5 outline-offset-[-3px]"
      >
        <Icon size={16} aria-hidden="true" className="shrink-0" />
        <span className="max-w-56 truncate">{name}</span>
        {isUnsaved && (
          <>
            <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-accent-base" />
            <span className="sr-only">{t('window.unsaved')}</span>
          </>
        )}
      </Button>
      <IconButton
        name={t('window.closeTab', { name })}
        icon={X}
        shortcut={view('closeTab').keys}
        onPress={onClose}
        className="size-6"
      />
    </div>
  );
}
