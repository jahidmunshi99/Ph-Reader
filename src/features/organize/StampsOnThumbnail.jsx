/**
 * @file Headers, page numbers and watermarks on the small picture of a page, before they are in the file.
 */
import { useDeferredValue, useEffect, useState } from 'react';
import { getPdf } from '../../services/pdf/engine.js';
import { readSpace } from '../../services/pdf/spaces.js';
import { join, partsOn, upright } from '../../services/stamps/layout.js';
import { useRevision } from '../../stores/documents-store.js';
import { StampShape } from './StampShape.jsx';
import { useStamps } from './use-stamps.js';

/**
 * Draws them over a picture that fits into the same box.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {number} props.position The page, from 1.
 * @returns {import('react').JSX.Element | null} The drawing, or nothing when there is none.
 */
export function StampsOnThumbnail({ id, position }) {
  // The page itself comes first while the person drags something.
  const stamps = useDeferredValue(useStamps(id).stamps);
  const revision = useRevision(id);
  const isNeeded = stamps.length > 0;
  const [found, setFound] = useState(
    /** @type {{ space: import('../../services/stamps/layout.js').Space, count: number } | null} */ (
      null
    ),
  );
  useEffect(() => {
    const pdf = isNeeded && getPdf(id);
    if (!pdf || position > pdf.numPages) return undefined;
    let isHere = true;
    readSpace(pdf, position).then(
      (space) => isHere && setFound({ space, count: pdf.numPages }),
      // The picture of a page that cannot be read is empty as well.
      () => {},
    );
    return () => {
      isHere = false;
    };
  }, [id, position, revision, isNeeded]);
  if (!found || !isNeeded) return null;

  const { space, count } = found;
  const { width, height, matrix } = upright(space);
  const [a, b, c, d, e, f] = matrix;
  // From the units of the page to what the person sees, and then with down as down.
  const back = join([1, 0, 0, -1, 0, height], [a, c, b, d, -(a * e + b * f), -(c * e + d * f)]);
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      data-stamps
      className="pointer-events-none absolute inset-0 size-full"
    >
      <g transform={`matrix(${back.join(' ')})`}>
        {stamps
          .flatMap((stamp) => partsOn(stamp, space, count))
          .map((part, index) => (
            <StampShape key={index} part={part} />
          ))}
      </g>
    </svg>
  );
}
