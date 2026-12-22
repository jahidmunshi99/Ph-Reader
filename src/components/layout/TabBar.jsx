/**
 * @file The open tabs, above the content and next to the rail. Today only Settings has one;
 * documents get theirs here later. Home has none, because it is the first place on the rail, so
 * without tabs the bar is not there. These are places to go to, like those on the rail, and not
 * ARIA tabs: on Home none of them is the current one.
 */
import { Plus, Settings, X } from 'lucide-react';
import { Button, Toolbar } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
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
  const isOpen = useWindowStore((state) => state.isSettingsOpen);
  const isCurrent = useWindowStore((state) => state.tab === 'settings');
  if (!isOpen) return null;
  const { name } = view('settings');
  return (
    <nav data-region aria-label={t('window.tabs')}>
      <Toolbar
        aria-label={t('window.tabs')}
        className="flex h-8.5 shrink-0 items-center gap-1 border-b border-line-divider px-2"
      >
        <div
          className={classNames(
            'flex h-full items-center border-t-3 pr-1.5',
            isCurrent ? 'border-accent-base bg-surface-raised font-semibold' : 'border-transparent',
          )}
        >
          <Button
            aria-current={isCurrent ? 'page' : undefined}
            onPress={() => openSettings()}
            className="focus-ring state-overlay flex h-full items-center gap-2 px-3.5 outline-offset-[-3px]"
          >
            <Settings size={16} aria-hidden="true" />
            {name}
          </Button>
          <IconButton
            name={t('window.closeTab', { name })}
            icon={X}
            shortcut={view('closeTab').keys}
            onPress={closeSettings}
            className="size-6"
          />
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
