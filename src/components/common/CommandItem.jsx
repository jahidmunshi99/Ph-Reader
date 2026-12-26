/**
 * @file A command in a menu. One that cannot be used stays reachable and says why.
 */
import { Check } from 'lucide-react';
import { MenuItem } from 'react-aria-components';
import { classNames } from '../../utils/class-names.js';

/**
 * One command in a menu.
 *
 * @param {object} props
 * @param {import('../../app/commands/use-command.js').CommandView} props.command What to show.
 * @param {() => void} props.onRun Runs it.
 * @returns {import('react').JSX.Element} The item.
 */
export function CommandItem({ command, onRun }) {
  const { name, keys, note, reason, isCurrent } = command;
  return (
    <MenuItem
      id={command.id}
      textValue={name}
      shouldCloseOnSelect={!reason}
      onAction={() => {
        if (!reason) onRun();
      }}
      render={(props) => {
        const own = /** @type {import('react').ComponentProps<'div'>} */ (
          /** @type {unknown} */ (props)
        );
        return (
          <div
            {...own}
            aria-disabled={reason ? true : undefined}
            aria-current={isCurrent || undefined}
          />
        );
      }}
      className="flex min-h-7.5 items-center gap-2.5 rounded-control px-2 text-primary outline-none data-focused:bg-accent-soft"
    >
      <span className="grid size-4 shrink-0 place-content-center">
        {isCurrent && <Check size={16} aria-hidden="true" />}
      </span>
      <span className={classNames('flex-1', reason && 'text-tertiary')}>{name}</span>
      <span className="text-small text-secondary">{reason ?? note ?? keys}</span>
    </MenuItem>
  );
}
