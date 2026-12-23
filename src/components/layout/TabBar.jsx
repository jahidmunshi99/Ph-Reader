/**
 * @file The open tabs, above the content and next to the rail: one for each document, then Settings.
 * Home has none, because it is the first place on the rail, so without tabs the bar is not there.
 * These are places to go to, like those on the rail, and not ARIA tabs: on Home none of them is the
 * current one.
 */
import { FileText, Plus, Settings, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Button, Toolbar } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { showDocument, useDocumentsStore } from '../../stores/documents-store.js';
import { hasChanges, useEditsStore } from '../../stores/edits-store.js';
import { requestClose } from '../../stores/saving.js';
import { closeSettings, openSettings, useWindowStore } from '../../stores/window-store.js';
import { classNames } from '../../utils/class-names.js';
import { IconButton } from '../common/Button.jsx';

/**
 * Draws the tab bar when a tab is open.
 *
 * @returns {import('react').JSX.Element | null} The tab bar.
 */
export function TabBar() {
  const { t } = useTranslation();
  const view = useCommandView();
  const isSettingsOpen = useWindowStore((state) => state.isSettingsOpen);
  const tab = useWindowStore((state) => state.tab);
  const workspace = useWindowStore((state) => state.workspace);
  const documents = useDocumentsStore((state) => state.documents);
  const activeId = useDocumentsStore((state) => state.activeId);
  // Drawn again when something changed.
  useEditsStore();
  if (!isSettingsOpen && documents.length === 0) return null;
  const isDocumentShown = tab === 'workspace' && workspace !== 'home';
  return (
    <nav data-region aria-label={t('window.tabs')}>
      <Toolbar
        aria-label={t('window.tabs')}
        className="flex h-8.5 shrink-0 items-center gap-1 border-b border-line-divider px-2"
      >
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
      </Toolbar>
    </nav>
  );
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
        'flex h-full shrink-0 items-center border-t-3 pr-1.5',
        isCurrent ? 'border-accent-base bg-surface-raised font-semibold' : 'border-transparent',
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
