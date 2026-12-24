/**
 * @file Draws a line or picture of a header, page number or watermark until it is in the file. The
 * helper program draws the same into the PDF, in `src-tauri/src/helper/stamps.rs`.
 */
import { pictureUrl } from '../../services/marks/pictures.js';
import { letterStyle } from '../../services/marks/text.js';

/** Browsers do not draw letters that are one unit high, so they are drawn larger and made smaller. */
const LARGE = 100;

/**
 * Draws a part in the units of its page, where up is up.
 *
 * @param {object} props
 * @param {import('../../services/stamps/layout.js').Part} props.part The part.
 * @returns {import('react').JSX.Element} The shape.
 */
export function StampShape({ part }) {
  const { text, image, font, isBold, color, opacity, matrix } = part;
  return (
    <g transform={`matrix(${matrix.join(' ')})`} opacity={opacity}>
      {image ? (
        <image
          href={pictureUrl(image)}
          width="1"
          height="1"
          transform="matrix(1 0 0 -1 0 1)"
          preserveAspectRatio="none"
        />
      ) : (
        <text
          {...letterStyle({ font, isBold })}
          fontSize={LARGE}
          fill={color}
          transform={`scale(${1 / LARGE} ${-1 / LARGE})`}
          xmlSpace="preserve"
        >
          {text}
        </text>
      )}
    </g>
  );
}
