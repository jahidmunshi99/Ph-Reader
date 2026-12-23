/**
 * @file Small marks beside the scroll bar for the pages with matches.
 */
import { useMemo } from 'react';
import { classNames } from '../../utils/class-names.js';

/**
 * Draws the marks. They only repeat what the search panel says.
 *
 * @param {object} props
 * @param {import('../../services/pdf/text-search.js').Match[]} props.matches The matches.
 * @param {number} props.pageCount Pages of the document.
 * @param {boolean} props.isFocusColumn Whether the progress line is at the edge.
 * @returns {import('react').JSX.Element} The marks.
 */
export function SearchMarks({ matches, pageCount, isFocusColumn }) {
  const pages = useMemo(() => [...new Set(matches.map(({ page }) => page))], [matches]);
  return (
    <div
      aria-hidden="true"
      className={classNames(
        'pointer-events-none absolute inset-y-3 w-2.5',
        isFocusColumn ? 'right-8' : 'right-4.5',
      )}
    >
      {pages.map((page) => (
        <span
          key={page}
          className="absolute h-0.75 w-full bg-accent-base"
          style={{ top: `${((page - 0.5) / pageCount) * 100}%` }}
        />
      ))}
    </div>
  );
}
