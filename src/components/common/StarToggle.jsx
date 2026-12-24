/**
 * @file The star that marks a file. A marked one is filled, so its colour is not the only sign.
 */
import { Star } from 'lucide-react';
import { ToggleButton } from 'react-aria-components';
import { classNames } from '../../utils/class-names.js';
import { Tooltip } from './Tooltip.jsx';

/**
 * Draws the star.
 *
 * @param {object} props
 * @param {string} props.name What it marks, for example "Star this file".
 * @param {boolean} props.isOn Whether the file has a star.
 * @param {() => void} props.onChange Gives the star or takes it away.
 * @param {string} [props.className] Extra classes for the layout only.
 * @returns {import('react').JSX.Element} The button with its tooltip.
 */
export function StarToggle({ name, isOn, onChange, className }) {
  return (
    <Tooltip text={name}>
      <ToggleButton
        aria-label={name}
        isSelected={isOn}
        onChange={onChange}
        className={classNames(
          'focus-ring state-overlay grid size-8 shrink-0 place-content-center rounded-control text-primary data-selected:text-warning-base',
          className,
        )}
      >
        <Star size={18} aria-hidden="true" className={isOn ? 'fill-page-highlight' : undefined} />
      </ToggleButton>
    </Tooltip>
  );
}
