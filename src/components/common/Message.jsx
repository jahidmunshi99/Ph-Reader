/**
 * @file Messages that stay in place: the banner under the toolbar and the notice inside a panel.
 */
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { classNames } from '../../utils/class-names.js';
import { IconButton } from './Button.jsx';

/** @typedef {'danger' | 'warning' | 'success' | 'info'} Tone */

/** @type {Record<Tone, { icon: import('lucide-react').LucideIcon, box: string, sign: string }>} */
const TONES = {
  danger: { icon: CircleAlert, box: 'border-danger-base bg-danger-soft', sign: 'text-danger-base' },
  warning: {
    icon: TriangleAlert,
    box: 'border-warning-base bg-warning-soft',
    sign: 'text-warning-base',
  },
  success: {
    icon: CircleCheck,
    box: 'border-success-base bg-success-soft',
    sign: 'text-success-base',
  },
  info: { icon: Info, box: 'border-info-base bg-info-soft', sign: 'text-info-base' },
};

/**
 * A problem or fact that stays until it is solved or closed. Problems are spoken at once.
 *
 * @param {object} props
 * @param {Tone} props.tone How serious it is.
 * @param {string} props.title What happened.
 * @param {string} props.text Whether files are safe and what to do now.
 * @param {import('react').ReactNode} [props.actions] Buttons for the next step.
 * @param {() => void} [props.onClose] Shows a close button.
 * @param {import('lucide-react').LucideIcon} [props.icon] Another sign than that of the tone.
 * @returns {import('react').JSX.Element} The banner, which F6 can reach.
 */
export function Banner({ tone, title, text, actions, onClose, icon }) {
  const { t } = useTranslation();
  const { icon: ToneIcon, box, sign } = TONES[tone];
  const Icon = icon ?? ToneIcon;
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      data-region
      tabIndex={-1}
      className={classNames(
        'flex shrink-0 flex-wrap items-center gap-3 border-b border-l-4 px-4 py-2.5',
        box,
      )}
    >
      <Icon size={20} aria-hidden="true" className={classNames('shrink-0', sign)} />
      <div className="min-w-60 flex-1">
        <p className="font-semibold">{title}</p>
        <p>{text}</p>
      </div>
      {actions}
      {onClose && <IconButton name={t('control.close')} icon={X} onPress={onClose} />}
    </div>
  );
}

/**
 * A fact about what a panel shows. It cannot be closed while it is true.
 *
 * @param {object} props
 * @param {Tone} props.tone How serious it is.
 * @param {string} props.title The fact.
 * @param {string} props.text What it means.
 * @returns {import('react').JSX.Element} The notice.
 */
export function Notice({ tone, title, text }) {
  const { icon: Icon, box, sign } = TONES[tone];
  return (
    <div className={classNames('flex gap-2.5 rounded-control border px-3 py-2', box)}>
      <Icon size={16} aria-hidden="true" className={classNames('mt-0.5 shrink-0', sign)} />
      <div>
        <p className={classNames('font-semibold', sign)}>{title}</p>
        <p className="text-small">{text}</p>
      </div>
    </div>
  );
}
