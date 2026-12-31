/**
 * @file The menu that opens with the right mouse button on a page in Organize, or with the menu key and
 * Shift+F10. It works on the chosen pages, with the same commands as the toolbar.
 */
import {
  ChevronRight,
  CopyPlus,
  FileInput,
  FilePlus,
  Plus,
  RotateCcw,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { useRef } from 'react';
import { Menu, MenuItem, Popover, Separator, SubmenuTrigger } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { writePageRanges } from '../../services/pdf/page-ranges.js';

const SHEET =
  'min-w-44 rounded-notification border border-line-divider bg-surface-raised p-1 shadow-popover';
const ITEM =
  'flex min-h-7.5 items-center gap-2.5 rounded-control px-3 text-primary outline-none data-disabled:text-tertiary data-focused:bg-accent-soft data-open:bg-accent-soft';

/**
 * Draws the menu.
 *
 * @param {object} props
 * @param {{ x: number, y: number } | null} props.place Where it opens in the window, or null while it is
 *   closed.
 * @param {number[]} props.positions The pages that it works on.
 * @param {() => void} props.onClose Called when it closes.
 * @returns {import('react').JSX.Element} The menu.
 */
export function PageMenu({ place, positions, onClose }) {
  const { t } = useTranslation();
  const view = useCommandView();
  const corner = useRef(/** @type {HTMLSpanElement | null} */ (null));
  const run = (/** @type {import('react').Key} */ key) => {
    // Choosing something in an inner menu closes only that one.
    onClose();
    runCommand(String(key));
  };
  const item = (
    /** @type {string} */ id,
    /** @type {import('lucide-react').LucideIcon} */ Icon,
    /** @type {string} */ label,
  ) => {
    const { reason, keys } = view(id);
    const note = reason ?? keys;
    return (
      <MenuItem id={id} textValue={label} isDisabled={Boolean(reason)} className={ITEM}>
        <Icon size={16} aria-hidden="true" />
        {label}
        {note && <span className="ml-auto pl-6 text-small text-secondary">{note}</span>}
      </MenuItem>
    );
  };
  const group = (
    /** @type {string} */ id,
    /** @type {import('lucide-react').LucideIcon} */ Icon,
    /** @type {string} */ label,
    /** @type {import('react').ReactNode} */ items,
  ) => (
    <SubmenuTrigger>
      <MenuItem id={id} textValue={label} className={ITEM}>
        <Icon size={16} aria-hidden="true" />
        {label}
        <ChevronRight size={14} aria-hidden="true" className="ml-auto" />
      </MenuItem>
      <Popover offset={-2} crossOffset={-4} className={SHEET}>
        <Menu className="outline-none" onAction={run}>
          {items}
        </Menu>
      </Popover>
    </SubmenuTrigger>
  );
  return (
    <>
      <span
        ref={corner}
        aria-hidden="true"
        className="pointer-events-none fixed size-0"
        style={{ left: place?.x ?? 0, top: place?.y ?? 0 }}
      />
      <Popover
        triggerRef={corner}
        isOpen={place !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) onClose();
        }}
        placement="bottom start"
        offset={0}
        className={SHEET}
      >
        <Menu
          aria-label={t('organize.menuOf', {
            count: positions.length,
            pages: writePageRanges(positions),
          })}
          autoFocus="first"
          className="outline-none"
          onAction={run}
        >
          {group(
            'insert',
            Plus,
            t('organize.insert'),
            <>
              {item('insertPages', FileInput, t('organize.fromFile'))}
              {item('insertBlank', FilePlus, t('organize.blank'))}
            </>,
          )}
          {item('duplicatePages', CopyPlus, t('organize.duplicate'))}
          {group(
            'rotate',
            RotateCw,
            t('organize.rotate'),
            <>
              {item('rotateRight', RotateCw, t('organize.rotateRight'))}
              {item('rotateLeft', RotateCcw, t('organize.rotateLeft'))}
            </>,
          )}
          <Separator className="my-1 h-px bg-line-divider" />
          {item('deletePages', Trash2, t('organize.delete'))}
        </Menu>
      </Popover>
    </>
  );
}
