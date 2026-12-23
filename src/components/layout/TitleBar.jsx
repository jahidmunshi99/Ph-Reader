/**
 * @file The title bar: save, undo, redo and the name of what is open. On Windows it also draws the
 * logo and the window buttons; on macOS the buttons of the system are in the place of the logo.
 */
import { Command, Minus, Redo2, Save, Square, Undo2, X } from 'lucide-react';
import { Button } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import logo from '../../assets/logo.svg';
import { usePlatform } from '../../app/platform.js';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { controlWindow } from '../../services/native/window.js';
import { classNames } from '../../utils/class-names.js';
import { IconButton } from '../common/Button.jsx';
import { Tooltip } from '../common/Tooltip.jsx';
import { Shortcut } from '../common/Shortcut.jsx';

/**
 * Draws the title bar. Empty space in it moves the window.
 *
 * @param {object} props
 * @param {string} props.title Name of what is open, with the app name.
 * @returns {import('react').JSX.Element} The title bar.
 */
export function TitleBar({ title }) {
  const { t } = useTranslation();
  const isMac = usePlatform().os === 'macos';
  const view = useCommandView();
  const quick = [
    { id: 'save', icon: Save },
    { id: 'undo', icon: Undo2 },
    { id: 'redo', icon: Redo2 },
  ];
  return (
    <div
      data-tauri-drag-region
      className={classNames(
        'relative flex shrink-0 items-center',
        isMac ? 'h-9.5 pl-22' : 'h-8 pl-2',
      )}
    >
      {!isMac && (
        <Tooltip text={t('window.goHome')}>
          <Button
            aria-label={t('window.goHome')}
            onPress={() => runCommand('workspace.home')}
            className="focus-ring mr-2 grid size-8 place-content-center rounded-control -outline-offset-2 state-overlay"
          >
            <img src={logo} alt="" className="size-6.5" />
          </Button>
        </Tooltip>
      )}
      <div className="flex gap-1">
        {quick.map(({ id, icon }) => (
          <IconButton
            key={id}
            name={view(id).name}
            icon={icon}
            shortcut={view(id).keys}
            unavailableReason={view(id).reason}
            onPress={() => runCommand(id)}
          />
        ))}
      </div>
      <p className="pointer-events-none absolute inset-x-0 truncate px-72 text-center">{title}</p>
      <div className="ml-auto flex h-full items-center">
        {isMac ? <CommandSearch /> : <WindowButtons />}
      </div>
    </div>
  );
}

/**
 * The button that opens the command palette. In a small window only its icon is left.
 *
 * @returns {import('react').JSX.Element} The button.
 */
export function CommandSearch() {
  const { t } = useTranslation();
  const { keys } = useCommandView()('commandPalette');
  return (
    <Button
      onPress={() => runCommand('commandPalette')}
      className="focus-ring state-surface-raised mr-2.5 flex min-h-6 items-center gap-2 rounded-control border border-line-control px-2 text-secondary compact:w-62"
    >
      <Command size={14} aria-hidden="true" />
      <span className="flex-1 text-left text-small max-compact:sr-only">{t('palette.title')}</span>
      <span className="max-compact:hidden">{keys && <Shortcut keys={keys} />}</span>
    </Button>
  );
}

/**
 * Minimize, maximize and close, as Windows draws them.
 *
 * @returns {import('react').JSX.Element} The buttons.
 */
function WindowButtons() {
  const { t } = useTranslation();
  const buttons = /** @type {const} */ ([
    { action: 'minimize', name: t('window.minimize'), icon: Minus },
    { action: 'toggleMaximize', name: t('window.maximize'), icon: Square },
    { action: 'close', name: t('window.close'), icon: X },
  ]);
  return (
    <div className="flex h-full">
      {buttons.map(({ action, name, icon: Icon }) => (
        <Button
          key={action}
          aria-label={name}
          // Reached with Alt+Space and the Window menu, like the buttons Windows draws itself.
          excludeFromTabOrder
          onPress={() => void controlWindow(action)}
          className={classNames(
            'grid h-full w-11.5 place-content-center text-primary',
            action === 'close'
              ? 'data-hovered:bg-window-close data-hovered:text-window-close-sign'
              : 'state-overlay',
          )}
        >
          <Icon size={action === 'toggleMaximize' ? 12 : 16} aria-hidden="true" />
        </Button>
      ))}
    </div>
  );
}
