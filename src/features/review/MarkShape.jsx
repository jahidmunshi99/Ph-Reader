/**
 * @file Draws a mark over its page until it is in the file. The helper program draws the same shapes
 * into the PDF, in `src-tauri/src/helper/appearance.rs`.
 */
import { sizeOf, uprightMatrix } from '../../services/marks/geometry.js';
import { pictureUrl } from '../../services/marks/pictures.js';
import { useLetters } from '../edit/words-actions.js';
import { BASELINE, letterStyle, LINE_HEIGHT, PADDING } from '../../services/marks/text.js';

/** @typedef {import('../../services/native/marks.js').Mark} Mark */

/** Length of the head of an arrow for each unit of its width. */
const HEAD = 4.5;

/**
 * Draws a mark in the units of its page.
 *
 * @param {object} props
 * @param {Mark} props.mark The mark.
 * @returns {import('react').JSX.Element | null} The shape.
 */
export function MarkShape({ mark }) {
  const { kind, color, width, rect, quads, strokes, line } = mark;
  const [left, bottom, right, top] = rect;
  const pen = {
    stroke: color,
    strokeWidth: width,
    fill: 'none',
    strokeLinecap: /** @type {const} */ ('round'),
    strokeLinejoin: /** @type {const} */ ('round'),
  };
  switch (kind) {
    case 'highlight':
      return <path d={quads.map(outline).join('')} fill={color} />;
    case 'underline':
    case 'strikeThrough':
      return (
        <>
          {quads.map((quad, index) => (
            <WordLine key={index} quad={quad} color={color} isUnder={kind === 'underline'} />
          ))}
        </>
      );
    case 'drawing':
      return <path d={strokes.map(polyline).join('')} {...pen} />;
    case 'rectangle':
      return (
        <rect
          x={left + width / 2}
          y={bottom + width / 2}
          width={Math.max(0, right - left - width)}
          height={Math.max(0, top - bottom - width)}
          {...pen}
          fill={mark.fill ?? 'none'}
          strokeLinejoin="miter"
        />
      );
    case 'ellipse':
      return (
        <ellipse
          cx={(left + right) / 2}
          cy={(bottom + top) / 2}
          rx={Math.max(0, (right - left - width) / 2)}
          ry={Math.max(0, (top - bottom - width) / 2)}
          {...pen}
          fill={mark.fill ?? 'none'}
        />
      );
    case 'line':
    case 'arrow':
      return (
        <path
          d={
            polyline(line ?? []) + (kind === 'arrow' ? polyline(arrowHead(line ?? [], width)) : '')
          }
          {...pen}
        />
      );
    case 'cover':
      return <rect x={left} y={bottom} width={right - left} height={top - bottom} fill={color} />;
    case 'textBox':
      return (
        <>
          {mark.replaces && <Paper space={mark.replaces.space} color={mark.replaces.paper} />}
          <g transform={uprightMatrix(rect, mark.turns)}>
            {mark.own ? (
              <OwnWords mark={mark} own={mark.own} />
            ) : (
              <Upright mark={mark} {...sizeOf(rect, mark.turns)} />
            )}
          </g>
        </>
      );
    case 'stamp':
    case 'note':
    case 'image':
      return (
        <g transform={uprightMatrix(rect, mark.turns)}>
          <Upright mark={mark} {...sizeOf(rect, mark.turns)} />
        </g>
      );
    default:
      return null;
  }
}

/**
 * Hides words of the page that others replace, until they are gone from the file.
 *
 * @param {object} props
 * @param {Mark['rect']} props.space Where they are.
 * @param {string} props.color The colour behind them.
 * @returns {import('react').JSX.Element} The surface.
 */
function Paper({ space: [left, bottom, right, top], color }) {
  // A little more, because the edges of letters are soft.
  const more = 0.5;
  return (
    <rect
      x={left - more}
      y={bottom}
      width={right - left + 2 * more}
      height={top - bottom}
      fill={color}
    />
  );
}

/**
 * Draws words in a font of the file.
 *
 * @param {object} props
 * @param {Mark} props.mark The words.
 * @param {NonNullable<Mark['own']>} props.own Their letters.
 * @returns {import('react').JSX.Element} The words.
 */
function OwnWords({ mark, own }) {
  const letters = useLetters(mark);
  if (!letters) return <Upright mark={mark} width={0} height={0} />;
  const byCode = new Map([...letters.known.values()].map((letter) => [letter.code, letter]));
  const { fontSize } = mark;
  return (
    <text
      fontFamily={`"${letters.family}"`}
      fontSize={fontSize}
      fill={mark.color}
      style={{ fontKerning: 'none', fontVariantLigatures: 'none' }}
    >
      {own.lines.map((line, index) => {
        let x = PADDING;
        const y = PADDING + (BASELINE + index * LINE_HEIGHT) * fontSize;
        return line.map((number, at) => {
          const letter = number < 0 ? undefined : byCode.get(number);
          const place = x;
          x += ((number < 0 ? -number : (letter?.width ?? 0)) / 1000) * fontSize;
          return (
            letter?.sign.trim() && (
              <tspan key={`${index} ${at}`} x={place} y={y}>
                {letter.sign}
              </tspan>
            )
          );
        });
      })}
    </text>
  );
}

/**
 * Draws what stands upright, from its top left corner down.
 *
 * @param {object} props
 * @param {Mark} props.mark The mark.
 * @param {number} props.width Its width.
 * @param {number} props.height Its height.
 * @returns {import('react').JSX.Element} The shape.
 */
function Upright({ mark, width, height }) {
  const { kind, color, lines, fontSize } = mark;
  if (kind === 'textBox') {
    return (
      <text {...letterStyle(mark)} fontSize={fontSize} fill={color} xmlSpace="preserve">
        {lines.map((words, index) => (
          <tspan key={index} x={PADDING} y={PADDING + (BASELINE + index * LINE_HEIGHT) * fontSize}>
            {words}
          </tspan>
        ))}
      </text>
    );
  }
  if (kind === 'image') {
    const size = { width, height };
    return <image href={pictureUrl(mark.image)} {...size} preserveAspectRatio="none" />;
  }
  if (kind === 'stamp') {
    const half = mark.width / 2;
    return (
      <>
        <rect
          x={half}
          y={half}
          width={width - mark.width}
          height={height - mark.width}
          fill="none"
          stroke={color}
          strokeWidth={mark.width}
        />
        <text
          x={(width - mark.textWidth) / 2}
          y={(height + 0.72 * fontSize) / 2}
          {...letterStyle({ isBold: true })}
          fontSize={fontSize}
          fill={color}
        >
          {lines[0]}
        </text>
      </>
    );
  }
  // A sheet with a folded corner and two lines.
  return (
    <g
      transform={`scale(${width} ${height})`}
      strokeWidth={0.05}
      strokeLinejoin="round"
      stroke={`color-mix(in srgb, ${color} 45%, black)`}
    >
      <path d="M.08 .92V.08H.92V.64L.64 .92Z" fill={color} />
      <path d="M.92 .64H.64V.92M.26 .3H.74M.26 .5H.6" fill="none" />
    </g>
  );
}

/**
 * Draws a line below or through words.
 *
 * @param {object} props
 * @param {number[]} props.quad The corners of the words.
 * @param {string} props.color The colour.
 * @param {boolean} props.isUnder Whether it is below them.
 * @returns {import('react').JSX.Element} The line.
 */
function WordLine({ quad, color, isUnder }) {
  const [x1 = 0, y1 = 0, x2 = 0, y2 = 0, x3 = 0, y3 = 0, x4 = 0, y4 = 0] = quad;
  const part = isUnder ? 0.08 : 0.45;
  return (
    <line
      x1={x3 + (x1 - x3) * part}
      y1={y3 + (y1 - y3) * part}
      x2={x4 + (x2 - x4) * part}
      y2={y4 + (y2 - y4) * part}
      stroke={color}
      strokeWidth={Math.max(0.5, Math.hypot(x1 - x3, y1 - y3) * 0.07)}
    />
  );
}

/**
 * Writes the way around words as an SVG path.
 *
 * @param {number[]} quad The corners: top left, top right, bottom left, bottom right.
 * @returns {string} The path.
 */
function outline([x1, y1, x2, y2, x3, y3, x4, y4]) {
  return `M${x1} ${y1}L${x2} ${y2}L${x4} ${y4}L${x3} ${y3}Z`;
}

/**
 * Writes points as an SVG path.
 *
 * @param {number[]} points x and y in turn.
 * @returns {string} The path.
 */
export function polyline(points) {
  let path = '';
  for (let index = 0; index + 1 < points.length; index += 2) {
    path += `${index === 0 ? 'M' : 'L'}${points[index]} ${points[index + 1]}`;
  }
  // A dot is a line to itself.
  return points.length === 2 ? `${path}h0` : path;
}

/**
 * Finds the head of an arrow.
 *
 * @param {number[]} line The arrow.
 * @param {number} width Its width.
 * @returns {number[]} Three points with the tip in the middle.
 */
function arrowHead([x1 = 0, y1 = 0, x2 = 0, y2 = 0], width) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const length = HEAD * Math.max(width, 1);
  const side = (/** @type {number} */ turn) => [
    x2 - length * Math.cos(angle + turn),
    y2 - length * Math.sin(angle + turn),
  ];
  return [...side(0.5), x2, y2, ...side(-0.5)];
}
