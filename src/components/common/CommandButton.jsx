/**
 * @file An icon in a toolbar that runs a command of the menus.
 */
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { IconButton } from './Button.jsx';

/**
 * Draws the button. Its name, keys and the reason why it is off come from the command.
 *
 * @param {object} props
 * @param {string} props.id The command.
 * @param {import('lucide-react').LucideIcon} props.icon The icon.
 * @returns {import('react').JSX.Element} The button.
 */
export function CommandButton({ id, icon }) {
  const { name, keys, reason } = useCommandView()(id);
  return (
    <IconButton
      size="large"
      name={name}
      icon={icon}
      shortcut={keys}
      unavailableReason={reason}
      onPress={() => runCommand(id)}
    />
  );
}
