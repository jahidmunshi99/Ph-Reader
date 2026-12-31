/**
 * @file Says in a word and with a sign whether a printer can work.
 */
import { Check, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { classNames } from '../../utils/class-names.js';

/**
 * Draws the word.
 *
 * @param {object} props
 * @param {import('../../services/native/printing.js').Printer['state']} props.state What is known.
 * @returns {import('react').JSX.Element} The word with its sign.
 */
export function PrinterState({ state }) {
  const { t } = useTranslation();
  const isReady = state === 'ready';
  const Icon = isReady ? Check : TriangleAlert;
  return (
    <span
      className={classNames(
        'flex shrink-0 items-center gap-1 text-small font-semibold',
        isReady ? 'text-success-base' : 'text-warning-base',
      )}
    >
      <Icon size={14} strokeWidth={2.5} aria-hidden="true" />
      {t(`print.state.${state}`)}
    </span>
  );
}
