/**
 * @file The dark rail on the left: the workspaces for a document, then Jobs and
 * Settings. Home is in the tab row. One stop with Tab,
 * arrows move inside it. In a small window only the icons are left.
 */
import { Clock3, Settings } from 'lucide-react';
import { Button, Toolbar } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { WORKSPACES } from '../../app/workspaces.js';
import { useWindowStore } from '../../stores/window-store.js';
import { classNames } from '../../utils/class-names.js';
import { Tooltip } from '../common/Tooltip.jsx';

/** Home is a place of its own, beside Tools in the tab row. */
const PLACES = WORKSPACES.filter(({ id }) => id !== 'home');

/**
 * Draws the rail.
 *
 * @returns {import('react').JSX.Element} The rail.
 */
export function Rail() {
  const { t } = useTranslation();
  const tab = useWindowStore((state) => state.tab);
  const isJobsOpen = useWindowStore((state) => state.panel === 'jobs');
  return (
    <nav aria-label={t('window.rail')} className="flex shrink-0 bg-surface-rail">
      <Toolbar
        orientation="vertical"
        aria-label={t('window.rail')}
        className="flex w-12 flex-col gap-1.5 overflow-y-auto py-2 compact:w-17"
      >
        {PLACES.map(({ id, icon }) => (
          <RailButton key={id} commandId={`workspace.${id}`} icon={icon} />
        ))}
        <span className="mx-3 mt-auto border-t border-line-control" />
        <RailButton commandId="jobs" icon={Clock3} isPressed={isJobsOpen} />
        <RailButton commandId="settings" icon={Settings} isCurrent={tab === 'settings'} />
      </Toolbar>
    </nav>
  );
}

/**
 * One place on the rail. The current one has a line, a fill and a brighter icon.
 *
 * @param {object} props
 * @param {string} props.commandId The command it runs.
 * @param {import('lucide-react').LucideIcon} props.icon The icon.
 * @param {boolean} [props.isCurrent] Whether it is shown now; the command knows it for workspaces.
 * @param {boolean} [props.isPressed] For a panel that opens and closes instead of a place.
 * @returns {import('react').JSX.Element} The button.
 */
function RailButton({ commandId, icon: Icon, isCurrent, isPressed }) {
  const command = useCommandView()(commandId);
  const isPanel = isPressed !== undefined;
  const isActive = isPressed ?? isCurrent ?? command.isCurrent ?? false;
  return (
    <Tooltip text={command.name} detail={command.keys} placement="right">
      <Button
        aria-label={command.name}
        aria-pressed={isPanel ? isPressed : undefined}
        aria-current={!isPanel && isActive ? 'page' : undefined}
        onPress={() => runCommand(commandId)}
        className={classNames(
          'relative mx-1.5 flex min-h-9 shrink-0 flex-col items-center justify-center gap-1 rounded-notification border border-transparent text-caption outline-2 -outline-offset-2 outline-transparent data-focus-visible:outline-accent-on-rail compact:min-h-12.5',
          isActive
            ? 'bg-rail-active font-semibold text-rail-active-sign'
            : 'text-on-rail data-hovered:bg-rail-active',
        )}
      >
        {isActive && (
          <span className="absolute inset-y-1.5 -left-1.5 w-0.75 rounded-r-full bg-accent-on-rail" />
        )}
        <Icon size={20} aria-hidden="true" className={isActive ? 'text-rail-icon' : undefined} />
        <span aria-hidden="true" className="max-compact:hidden">
          {command.name}
        </span>
      </Button>
    </Tooltip>
  );
}
