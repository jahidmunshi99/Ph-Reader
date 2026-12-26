/**
 * @file An icon in a toolbar that runs a command of the menus.
 */
import { ArrowDown } from 'lucide-react';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { IconButton } from './Button.jsx';

/**
 * Draws the button. Its name, keys and the reason why it is off come from the command.
 *
 * @param {object} props
 * @param {string} props.id The command.
 * @param {import('lucide-react').LucideIcon} props.icon The icon.
 * @param {string} [props.news] What is new behind it, also spoken. The button gets a mark then.
 * @returns {import('react').JSX.Element} The button.
 */
export function CommandButton({ id, icon, news }) {
  const { name, keys, reason } = useCommandView()(id);
  const button = (
    <IconButton
      size="large"
      name={news ? `${name}, ${news}` : name}
      icon={icon}
      shortcut={keys}
      unavailableReason={reason}
      onPress={() => runCommand(id)}
    />
  );
  if (!news) return button;
  return (
    <span className="relative flex">
      {button}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-0.5 -right-0.5 grid size-4 place-content-center rounded-full bg-accent-base text-on-accent"
      >
        <ArrowDown size={12} strokeWidth={3} />
      </span>
    </span>
  );
}
