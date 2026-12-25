/**
 * @file Buttons of the design system: primary, secondary, soft, danger and quiet, with or without
 * an icon, and the square icon button for toolbars.
 */
import { Button as AriaButton } from 'react-aria-components';
import { classNames } from '../../utils/class-names.js';
import { Tooltip } from './Tooltip.jsx';

/**
 * @typedef {import('lucide-react').LucideIcon} Icon
 * @typedef {'primary' | 'secondary' | 'soft' | 'danger' | 'quiet'} ButtonLook
 */

const BASE =
  'focus-ring inline-flex shrink-0 items-center justify-center gap-2 rounded-control border ' +
  'text-body whitespace-nowrap transition-colors duration-100';

/** @type {Record<ButtonLook, string>} */
const LOOKS = {
  primary: 'state-accent-base border-transparent font-semibold text-on-accent',
  secondary: 'state-surface-raised border-line-control font-medium text-primary',
  soft: 'state-accent-soft border-transparent font-medium text-accent-base',
  danger: 'state-danger-base border-transparent font-semibold text-on-danger',
  quiet: 'state-overlay border-transparent font-medium text-primary',
};

const UNAVAILABLE =
  'border-line-divider bg-transparent font-medium text-tertiary strong-contrast:border-dashed';

/** @type {Record<'toolbar' | 'dialog' | 'main', string>} */
const SIZES = {
  toolbar: 'min-h-7 px-2.5',
  dialog: 'min-h-8 px-3.5',
  main: 'min-h-9.5 px-7',
};

/**
 * Properties every button shares. An unavailable button stays reachable with the keyboard, so that
 * everyone can find out why it does not work.
 *
 * @param {string | undefined} reason Why the button cannot be used, or nothing when it can.
 * @param {(() => void) | undefined} onPress What the button does.
 * @returns {Partial<import('react-aria-components').ButtonProps>} Properties for the button.
 */
export function availability(reason, onPress) {
  if (!reason) return { onPress };
  return {
    render: (props) => <button {...props} aria-disabled="true" />,
  };
}

/**
 * A button with words. The words say what will happen; "…" at the end means it asks first.
 *
 * @param {object} props
 * @param {import('react').ReactNode} props.children The words.
 * @param {() => void} [props.onPress] What happens.
 * @param {ButtonLook} [props.look] Only one primary button in a view.
 * @param {'toolbar' | 'dialog' | 'main'} [props.size] Height for the place it is in.
 * @param {Icon} [props.icon] Icon before the words.
 * @param {string} [props.unavailableReason] Turns the button off and tells why.
 * @param {string} [props.shortcut] Keys that do the same, for the tooltip.
 * @param {boolean} [props.autoFocus] Takes the focus when it appears.
 * @param {string} [props.className] Extra classes for the layout only.
 * @returns {import('react').JSX.Element} The button.
 */
export function Button({
  children,
  onPress,
  look = 'secondary',
  size = 'dialog',
  icon: Icon,
  unavailableReason,
  shortcut,
  autoFocus,
  className,
}) {
  const button = (
    <AriaButton
      {...availability(unavailableReason, onPress)}
      autoFocus={autoFocus}
      className={classNames(
        BASE,
        SIZES[size],
        unavailableReason ? UNAVAILABLE : LOOKS[look],
        className,
      )}
    >
      {Icon && <Icon size={16} aria-hidden="true" />}
      {children}
    </AriaButton>
  );
  if (!unavailableReason && !shortcut) return button;
  return <Tooltip text={unavailableReason ?? shortcut ?? ''}>{button}</Tooltip>;
}

/**
 * A square button with only an icon. Its name is always spoken and shown in a tooltip.
 *
 * @param {object} props
 * @param {string} props.name What the button does.
 * @param {Icon} props.icon The icon.
 * @param {() => void} [props.onPress] What happens.
 * @param {string} [props.shortcut] Keys that do the same.
 * @param {string} [props.unavailableReason] Turns the button off and tells why.
 * @param {'small' | 'large'} [props.size] 28 or 32 px.
 * @param {string} [props.className] Extra classes for the layout only.
 * @returns {import('react').JSX.Element} The button with its tooltip.
 */
export function IconButton({
  name,
  icon: Icon,
  onPress,
  shortcut,
  unavailableReason,
  size = 'small',
  className,
}) {
  return (
    <Tooltip text={name} detail={unavailableReason ?? shortcut}>
      <AriaButton
        {...availability(unavailableReason, onPress)}
        aria-label={name}
        className={classNames(
          BASE,
          size === 'large' ? 'size-8' : 'size-7',
          unavailableReason
            ? 'border-transparent bg-transparent text-tertiary strong-contrast:border-dashed strong-contrast:border-line-divider'
            : LOOKS.quiet,
          className,
        )}
      >
        <Icon size={size === 'large' ? 18 : 16} aria-hidden="true" />
      </AriaButton>
    </Tooltip>
  );
}

/**
 * A text link that does something in the app.
 *
 * @param {object} props
 * @param {import('react').ReactNode} props.children The words.
 * @param {() => void} props.onPress What happens.
 * @param {import('react').ReactNode} [props.about] Words for screen readers after the visible ones.
 * @param {Icon} [props.icon] Icon before the words.
 * @param {string} [props.unavailableReason] Turns the link off and tells why.
 * @param {boolean} [props.autoFocus] Takes the focus when it appears.
 * @returns {import('react').JSX.Element} The link.
 */
export function LinkButton({ children, onPress, about, icon: Icon, unavailableReason, autoFocus }) {
  const link = (
    <AriaButton
      {...availability(unavailableReason, onPress)}
      autoFocus={autoFocus}
      className={classNames(
        'focus-ring inline-flex min-h-6 items-center gap-1.5 rounded-key font-semibold',
        unavailableReason
          ? 'text-tertiary'
          : 'text-accent-base underline-offset-4 data-hovered:underline',
      )}
    >
      {Icon && <Icon size={16} aria-hidden="true" />}
      {children}
      {about && <span className="sr-only"> {about}</span>}
    </AriaButton>
  );
  return unavailableReason ? <Tooltip text={unavailableReason}>{link}</Tooltip> : link;
}
