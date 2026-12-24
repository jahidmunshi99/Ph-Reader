/**
 * @file The small dark label that names a control.
 */
import { Tooltip as AriaTooltip, TooltipTrigger } from 'react-aria-components';

/**
 * Shows a name after half a second or on keyboard focus. Esc hides it.
 *
 * @param {object} props
 * @param {string} props.text The name, or the reason a control is off.
 * @param {string} [props.detail] A second line, such as the shortcut.
 * @param {import('react').ReactNode} props.children The control it belongs to.
 * @param {'top' | 'right' | 'bottom' | 'left'} [props.placement] Side of the control it opens on.
 * @returns {import('react').JSX.Element} The control with its tooltip.
 */
export function Tooltip({ text, detail, children, placement = 'bottom' }) {
  return (
    <TooltipTrigger delay={500} closeDelay={0}>
      {children}
      <AriaTooltip
        offset={8}
        placement={placement}
        className="max-w-80 rounded-control border border-transparent bg-surface-rail px-2.5 py-1.5 text-small text-on-rail shadow-popover transition-opacity duration-100 data-entering:opacity-0"
      >
        <span className="font-semibold">{text}</span>
        {detail && <span className="block">{detail}</span>}
      </AriaTooltip>
    </TooltipTrigger>
  );
}
