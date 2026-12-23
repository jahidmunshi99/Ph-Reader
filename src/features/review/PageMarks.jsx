/**
 * @file The marks of one page.
 */
import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { classNames } from '../../utils/class-names.js';
import { isMovable, moveMark, simplify, complete } from '../../services/marks/geometry.js';
import { isOwn } from '../../services/marks/replay.js';
import { toPage } from '../../services/pdf/mark-layers.js';
import { changeMark, edit, useEditsStore } from '../../stores/edits-store.js';
import { selectMark, useReviewStore } from '../../stores/review-store.js';
import { MarkFrame } from './MarkFrame.jsx';
import { MarkShape, polyline } from './MarkShape.jsx';
import { placeStyle, useDrag } from './on-page.js';
import { focusFrame, isWordTool, markBetween, newMark, putMark } from './review-actions.js';
import { TextBoxEditor } from './TextBoxEditor.jsx';

/**
 * @typedef {import('../../services/native/marks.js').Mark} Mark
 * @typedef {import('../../services/pdf/mark-layers.js').MarkLayer} MarkLayer
 */

/** Lines that are drawn this soon after each other belong to one drawing, in milliseconds. */
const SAME_DRAWING = 1500;

/**
 * Draws the marks of a page.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {MarkLayer} props.layer The page.
 * @param {Mark[]} props.marks Its marks.
 * @param {ReadonlySet<string>} props.drawn The marks that are not in the file like this.
 * @param {boolean} props.isReview Whether marks can be chosen.
 * @param {import('../../stores/review-store.js').Tool | null} props.tool The tool.
 * @param {boolean} props.mayChange Whether the document allows changes.
 * @param {string | null} props.selectedId The chosen mark.
 * @returns {import('react').JSX.Element} The marks.
 */
export function PageMarks({ id, layer, marks, drawn, isReview, tool, mayChange, selectedId }) {
  const isWriting = useReviewStore((state) => state.isWriting);
  const newTextBox = useReviewStore((state) => state.newTextBox);
  // How a mark looks while it is moved, before that is a change of the document.
  const [draft, setDraft] = useState(/** @type {Mark | null} */ (null));
  const chosen = marks.find((mark) => mark.id === selectedId);
  const selected = draft && draft.id === chosen?.id ? draft : chosen;
  const mayEdit = Boolean(selected && mayChange && isOwn(selected) && !selected.isLocked);
  const isEditing = mayEdit && isWriting && selected?.kind === 'textBox';
  const box = newTextBox?.page === layer.page ? newTextBox : isEditing ? selected : null;

  const shown = marks
    .filter((mark) => drawn.has(mark.id) || mark.id === draft?.id)
    .map((mark) => (mark.id === draft?.id ? draft : mark))
    .filter((mark) => mark.id !== box?.id);
  const svg = {
    viewBox: `0 0 ${layer.width} ${layer.height}`,
    preserveAspectRatio: 'none',
    'aria-hidden': true,
  };
  const transform = `matrix(${layer.matrix.join(' ')})`;
  const shapes = (/** @type {Mark[]} */ list) => (
    <g transform={transform}>
      {list.map((mark) => (
        <MarkShape key={mark.id} mark={mark} turns={layer.turns} />
      ))}
    </g>
  );
  return (
    <>
      {createPortal(
        <svg {...svg}>{shapes(shown.filter(({ kind }) => kind === 'highlight'))}</svg>,
        layer.markers,
      )}
      <svg {...svg}>{shapes(shown.filter(({ kind }) => kind !== 'highlight'))}</svg>
      {isReview && !tool && (
        <>
          <svg {...svg}>
            <g transform={transform}>
              {marks.map((mark) => (
                <Target
                  key={mark.id}
                  mark={mark}
                  layer={layer}
                  isFixed={!mayChange || !isOwn(mark) || mark.isLocked}
                  onDraft={setDraft}
                  onMove={(moved) => changeMark(id, moved)}
                />
              ))}
            </g>
          </svg>
          {marks
            .filter(({ kind }) => kind === 'hidden')
            .map((mark) => (
              <NotShown key={mark.id} layer={layer} mark={mark} />
            ))}
          {selected && !box && (
            <MarkFrame
              key={selected.id}
              id={id}
              mark={selected}
              layer={layer}
              mayEdit={mayEdit}
              onDraft={setDraft}
            />
          )}
        </>
      )}
      {tool && !isWordTool(tool) && <Paper id={id} layer={layer} tool={tool} />}
      {isReview && box && (
        <TextBoxEditor key={box.id} id={id} mark={box} layer={layer} isNew={box === newTextBox} />
      )}
    </>
  );
}

/**
 * The part of a mark that can be clicked and dragged. Marks on words are found by the page area, so
 * that the words below can still be chosen.
 *
 * @param {object} props
 * @param {Mark} props.mark The mark.
 * @param {MarkLayer} props.layer The page.
 * @param {boolean} props.isFixed Whether it cannot be moved.
 * @param {(mark: Mark | null) => void} props.onDraft Shows the mark in another place.
 * @param {(mark: Mark) => void} props.onMove Puts it there.
 * @returns {import('react').JSX.Element | null} The part.
 */
function Target({ mark, layer, isFixed, onDraft, onMove }) {
  const drag = useDrag(layer, (by, isEnd) => {
    if (isFixed || !isMovable(mark)) return;
    const moved = moveMark(mark, by, layer.box);
    onDraft(isEnd ? null : moved);
    if (isEnd) onMove(moved);
  });
  if (mark.quads.length > 0) return null;
  const [left, bottom, right, top] = mark.rect;
  const props = {
    ...drag,
    onPointerDown: (/** @type {import('react').PointerEvent<Element>} */ event) => {
      if (event.button !== 0) return;
      selectMark(mark.id);
      focusFrame(mark.id);
      drag.onPointerDown(event);
    },
    // The browser would give the focus to the page area.
    onMouseDown: (/** @type {import('react').MouseEvent} */ event) => event.preventDefault(),
    onDoubleClick: () => selectMark(mark.id, mark.kind === 'textBox'),
    className: classNames('target', !isFixed && isMovable(mark) && 'cursor-move'),
  };
  const line = { fill: 'none', strokeWidth: Math.max(10, mark.width + 6) };
  if (mark.kind === 'drawing') return <path d={mark.strokes.map(polyline).join('')} {...line} {...props} />; // prettier-ignore
  if (mark.line) return <path d={polyline(mark.line)} {...line} {...props} />;
  const place = { x: left, y: bottom, width: right - left, height: top - bottom };
  // Only its edge, so that the words inside can be chosen.
  if (mark.kind === 'rectangle' || mark.kind === 'ellipse') {
    return <rect {...place} {...line} {...props} />;
  }
  return <rect {...place} {...props} />;
}

/**
 * Lies over the page while a tool is in use, and makes marks where the person clicks or drags.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {MarkLayer} props.layer The page.
 * @param {Exclude<import('../../stores/review-store.js').Tool, import('../../stores/review-store.js').WordTool>} props.tool
 *   The tool.
 * @returns {import('react').JSX.Element} The surface.
 */
function Paper({ id, layer, tool }) {
  const points = useRef(/** @type {number[]} */ ([]));
  const [draft, setDraft] = useState(/** @type {Mark | null} */ (null));
  const last = useRef(/** @type {{ id: string, at: number } | null} */ (null));
  const at = (/** @type {import('react').PointerEvent} */ event) =>
    toPage(layer, event.clientX, event.clientY);

  const makeMark = (/** @type {[number, number]} */ to) => {
    if (tool === 'drawing') {
      const { style } = useReviewStore.getState();
      const mark = newMark('drawing', layer, style.pen);
      return complete({ ...mark, strokes: [[...points.current]] });
    }
    const [x = 0, y = 0] = points.current;
    return markBetween(tool, layer, [x, y], to);
  };
  const finish = (/** @type {import('react').PointerEvent} */ event) => {
    if (points.current.length === 0) return;
    const mark = makeMark(at(event));
    points.current = [];
    setDraft(null);
    if (tool !== 'drawing') {
      void putMark(id, mark);
      return;
    }
    const stroke = simplify(mark.strokes[0] ?? []);
    const now = Date.now();
    const known = useEditsStore.getState()[id]?.now.marks ?? [];
    const before = known.find((item) => item.id === last.current?.id);
    if (before && now - (last.current?.at ?? 0) < SAME_DRAWING) {
      const joined = complete({ ...before, strokes: [...before.strokes, stroke] });
      // Not `changeMark`, because every line is a step of its own.
      edit(id, { type: 'change', mark: joined, at: new Date().toISOString() });
      last.current = { id: before.id, at: now };
    } else {
      edit(id, { type: 'add', mark: complete({ ...mark, strokes: [stroke] }) });
      last.current = { id: mark.id, at: now };
    }
  };
  return (
    <div
      className="paper"
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        points.current = at(event);
      }}
      onPointerMove={(event) => {
        if (points.current.length === 0) return;
        if (tool === 'drawing') points.current.push(...at(event));
        setDraft(makeMark(at(event)));
      }}
      onPointerUp={finish}
      onPointerCancel={() => {
        points.current = [];
        setDraft(null);
      }}
    >
      {draft && (
        <svg
          viewBox={`0 0 ${layer.width} ${layer.height}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <g transform={`matrix(${layer.matrix.join(' ')})`}>
            {draft.kind === 'textBox' ? (
              <rect
                x={draft.rect[0]}
                y={draft.rect[1]}
                width={draft.rect[2] - draft.rect[0]}
                height={draft.rect[3] - draft.rect[1]}
                className="outline-only"
              />
            ) : (
              <MarkShape mark={draft} turns={layer.turns} />
            )}
          </g>
        </svg>
      )}
    </div>
  );
}

/**
 * Says where something is that the app cannot show.
 *
 * @param {object} props
 * @param {MarkLayer} props.layer The page.
 * @param {Mark} props.mark The mark.
 * @returns {import('react').JSX.Element} The box.
 */
function NotShown({ layer, mark }) {
  const { t } = useTranslation();
  return (
    <span className="not-shown" style={placeStyle(layer, mark.rect)} aria-hidden="true">
      {t('review.notShown')}
    </span>
  );
}
