/**
 * @file Shows the keys of a shortcut.
 */
import { Keyboard } from 'react-aria-components';

/**
 * Draws a shortcut in a small frame.
 *
 * @param {object} props
 * @param {string} props.keys The keys as the system writes them, from `formatShortcut`.
 * @returns {import('react').JSX.Element} The keys.
 */
export function Shortcut({ keys }) {
  return (
    <Keyboard className="inline-flex min-h-5 items-center rounded-key border border-line-divider bg-surface-raised px-1.5 font-sans text-caption text-secondary">
      {keys}
    </Keyboard>
  );
}
