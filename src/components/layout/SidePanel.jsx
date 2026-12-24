/**
 * @file The frame of a panel beside the content.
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
 * @param {import('react').ReactNode} [props.top] What stays in place above the content.
 * @param {import('react').ReactNode} props.children The content, which scrolls.
 * @param {boolean} [props.isOverPage] Lies over the pages when the window is narrow.
 * @param {'left' | 'right'} [props.side] Where it stands.
 * @returns {import('react').JSX.Element} The panel.
 */
export function SidePanel({ title, onClose, top, children, isOverPage, side = 'right' }) {
  const { t } = useTranslation();
  return (
    <aside
      data-region
      aria-label={title}
      className={classNames(
        'flex w-75 shrink-0 flex-col border-line-divider bg-surface-panel',
        side === 'left' ? 'border-r' : 'border-l compact:w-85',
        isOverPage &&
          'max-compact:absolute max-compact:inset-y-0 max-compact:z-20 max-compact:shadow-popover',
        isOverPage && (side === 'left' ? 'max-compact:left-11' : 'max-compact:right-0'),
      )}
    >
      <header className="flex min-h-11 items-center justify-between border-b border-line-divider pr-2 pl-4">
        <h2 className="text-title-s font-bold">{title}</h2>
        <IconButton name={t('control.close')} icon={X} onPress={onClose} />
      </header>
      {top && <div className="px-4 pt-4 pb-2.5">{top}</div>}
      <div
        className={classNames(
          'relative min-h-0 flex-1 overflow-y-auto px-4 pb-4',
          top ? 'pt-1' : 'pt-4',
        )}
      >
        {children}
      </div>
    </aside>
  );
}
