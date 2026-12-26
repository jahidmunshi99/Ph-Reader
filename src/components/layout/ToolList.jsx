/**
 * @file The right side of a document: every tool, with its name while reading and as an icon beside
 * the panels of a tool or in a small window. One stop with Tab, arrows move inside it.
 */
import {
  Combine,
  LayoutGrid,
  MessageSquareText,
  Pencil,
  ScanText,
  Shield,
  TextCursorInput,
  Upload,
} from 'lucide-react';
import { Button, Toolbar } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { useWindowStore } from '../../stores/window-store.js';
import { classNames } from '../../utils/class-names.js';
import { availability } from '../common/Button.jsx';
import { Tooltip } from '../common/Tooltip.jsx';
import { SideHandle } from './SideHandle.jsx';

const ENTRIES = [
  { id: 'workspace.review', icon: MessageSquareText },
  { id: 'workspace.edit', icon: Pencil },
  { id: 'workspace.organize', icon: LayoutGrid },
  { id: 'combineFiles', icon: Combine },
  { id: 'fillForms', icon: TextCursorInput },
  { id: 'workspace.protect', icon: Shield },
  { id: 'recogniseText', icon: ScanText },
  { id: 'convert', icon: Upload },
];

/**
 * Draws the list with the strip that hides it.
 *
 * @returns {import('react').JSX.Element} The right side.
 */
export function ToolList() {
  const { t } = useTranslation();
  const isOpen = useWindowStore((state) => state.isRightSideOpen);
  const isSlim = useWindowStore(
    ({ workspace, panel, isForms }) => workspace !== 'read' || panel !== null || isForms,
  );
  return (
    <div data-region className="flex shrink-0">
      <SideHandle side="right" />
      {isOpen && (
        <nav aria-label={t('window.toolList')} className="flex bg-surface-panel">
          <Toolbar
            orientation="vertical"
            aria-label={t('window.toolList')}
            className={classNames(
              'flex w-13 flex-col gap-0.75 overflow-y-auto border-l border-line-divider px-1.5 py-2.5',
              !isSlim && 'compact:w-54 compact:px-2',
            )}
          >
            {ENTRIES.map((entry) => (
              <Entry key={entry.id} {...entry} isSlim={isSlim} />
            ))}
          </Toolbar>
        </nav>
      )}
    </div>
  );
}

/**
 * One tool.
 *
 * @param {object} props
 * @param {string} props.id The command that opens it.
 * @param {import('lucide-react').LucideIcon} props.icon Its icon.
 * @param {boolean} props.isSlim Whether only the icon is shown.
 * @returns {import('react').JSX.Element} The button.
 */
function Entry({ id, icon: Icon, isSlim }) {
  const { name, keys, reason, isCurrent } = useCommandView()(id);
  return (
    <Tooltip text={name} detail={reason ?? keys} placement="left">
      <Button
        {...availability(reason, () => runCommand(id))}
        aria-label={name}
        aria-current={isCurrent ? 'page' : undefined}
        className={classNames(
          'focus-ring flex row-10 shrink-0 items-center gap-3.5 rounded-control border px-2.25 text-left -outline-offset-2',
          !isSlim && 'compact:row-11 compact:px-3',
          isCurrent ? 'border-accent-base bg-accent-soft text-accent-base' : 'border-transparent',
          reason ? 'text-tertiary' : !isCurrent && 'state-overlay',
        )}
      >
        <Icon
          size={20}
          aria-hidden="true"
          className={classNames('shrink-0', !reason && 'text-accent-base')}
        />
        <span aria-hidden="true" className={isSlim ? 'hidden' : 'truncate max-compact:hidden'}>
          {name}
        </span>
      </Button>
    </Tooltip>
  );
}
