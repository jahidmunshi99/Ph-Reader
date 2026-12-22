/**
 * @file The frame of the one panel on the right.
 */
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { IconButton } from '../common/Button.jsx';

/**
 * Draws a panel with its title and a close button.
 *
 * @param {object} props
 * @param {string} props.title What the panel is about.
 * @param {() => void} props.onClose Closes it.
 * @param {import('react').ReactNode} props.children The content.
 * @returns {import('react').JSX.Element} The panel.
 */
export function RightPanel({ title, onClose, children }) {
  const { t } = useTranslation();
  return (
    <aside
      data-region
      aria-label={title}
      className="flex w-75 shrink-0 flex-col border-l border-line-divider bg-surface-panel compact:w-85"
    >
      <header className="flex min-h-11 items-center justify-between border-b border-line-divider pr-2 pl-4">
        <h2 className="text-title-s font-bold">{title}</h2>
        <IconButton name={t('control.close')} icon={X} onPress={onClose} />
      </header>
      <div className="overflow-y-auto p-4">{children}</div>
    </aside>
  );
}
