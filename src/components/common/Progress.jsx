/**
 * @file Progress of a task, as a bar and always also in words.
 */
import { Label, ProgressBar } from 'react-aria-components';

/**
 * A bar for a task whose length is known.
 *
 * @param {object} props
 * @param {string} props.label What is being done.
 * @param {number} props.percent From 0 to 100.
 * @returns {import('react').JSX.Element} The bar with its label.
 */
export function Progress({ label, percent }) {
  return (
    <ProgressBar value={percent} className="flex flex-col gap-1.5">
      {({ valueText }) => (
        <>
          <span className="flex justify-between gap-4">
            <Label>{label}</Label>
            <span className="text-secondary">{valueText}</span>
          </span>
          <span className="h-2 overflow-hidden rounded-full border border-line-control bg-surface-hover">
            <span className="block h-full bg-accent-base" style={{ width: `${percent}%` }} />
          </span>
        </>
      )}
    </ProgressBar>
  );
}
