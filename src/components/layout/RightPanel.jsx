/**
 * @file The frame of the one panel on the right.
 */
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { classNames } from '../../utils/class-names.js';
import { IconButton } from '../common/Button.jsx';

/**
 * Draws a panel with its title and a close button.
 *
 * @param {object} props
 * @param {string} props.title What the panel is about.
 * @param {() => void} props.onClose Closes it.
 * @param {import('react').ReactNode} props.children The content.
 * @param {boolean} [props.isOverPage] Lies over the pages when the window is narrow.
 * @returns {import('react').JSX.Element} The panel.
 */
export function RightPanel({ title, onClose, children, isOverPage }) {
  const { t } = useTranslation();
  return (
    <aside
      data-region
      aria-label={title}
      className={classNames(
        'flex w-75 shrink-0 flex-col border-l border-line-divider bg-surface-panel compact:w-85',
        isOverPage &&
          'max-compact:absolute max-compact:inset-y-0 max-compact:right-0 max-compact:z-20 max-compact:shadow-popover',
      )}
    >
      <header className="flex min-h-11 items-center justify-between border-b border-line-divider pr-2 pl-4">
        <h2 className="text-title-s font-bold">{title}</h2>
        <IconButton name={t('control.close')} icon={X} onPress={onClose} />
      </header>
      <div className="relative overflow-y-auto p-4">{children}</div>
    </aside>
  );
}
