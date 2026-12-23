/**
 * @file The dialog: one task with a start and an end, or an answer that is needed now.
 */
import { X } from 'lucide-react';
import { Dialog as AriaDialog, Heading, Modal, ModalOverlay } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { classNames } from '../../utils/class-names.js';
import { IconButton } from './Button.jsx';

/** @type {Record<'small' | 'medium' | 'large', string>} */
const WIDTHS = { small: 'max-w-120', medium: 'max-w-155', large: 'max-w-220' };

/**
 * A dialog over the window. The focus goes into it and returns to where it was. Esc closes it.
 *
 * @param {object} props
 * @param {boolean} props.isOpen Whether it is shown.
 * @param {() => void} props.onClose Called by Esc and the close button.
 * @param {string} props.title What it is about.
 * @param {import('lucide-react').LucideIcon} [props.icon] Sign before the title.
 * @param {import('react').ReactNode} props.children The content.
 * @param {import('react').ReactNode} props.actions Cancel first, the main action last.
 * @param {'small' | 'medium' | 'large'} [props.width] 480, 620 or 880 px.
 * @returns {import('react').JSX.Element} The dialog.
 */
export function Dialog({ isOpen, onClose, title, icon: Icon, children, actions, width = 'small' }) {
  const { t } = useTranslation();
  return (
    <ModalOverlay
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      className="fixed inset-0 z-50 grid place-items-center bg-scrim p-4 transition-opacity duration-150 data-entering:opacity-0 data-exiting:opacity-0"
    >
      <Modal
        className={classNames(
          'flex max-h-full w-full flex-col rounded-card border border-line-divider bg-surface-raised shadow-popover',
          WIDTHS[width],
        )}
      >
        <AriaDialog className="flex min-h-0 flex-col outline-none">
          <header className="flex items-start gap-4 px-5.5 pt-5">
            <Heading slot="title" className="flex flex-1 gap-2.5 text-title-m font-bold">
              {Icon && (
                <Icon size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-accent-base" />
              )}
              {title}
            </Heading>
            <IconButton name={t('control.close')} icon={X} onPress={onClose} />
          </header>
          <div className="overflow-y-auto px-5.5 py-4">{children}</div>
          <footer className="flex flex-wrap justify-end gap-2 px-5.5 pb-5">{actions}</footer>
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}
