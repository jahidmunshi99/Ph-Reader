/**
 * @file The words that a page has already. A click opens them for changing.
 */
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { placeStyle } from '../review/on-page.js';
import { openWords, useRuns } from './words-actions.js';

/**
 * Draws a button over all words that look the same and stand beside each other. Together they are one
 * stop for the Tab key, and the arrow keys go through them.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {import('../../services/pdf/mark-layers.js').MarkLayer} props.layer The page.
 * @param {readonly (import('../../services/native/marks.js').Mark | null)[]} props.marks What is on it,
 *   and what is being written.
 * @returns {import('react').JSX.Element | null} The buttons, or a note when there is nothing to change.
 */
export function PageWords({ id, layer, marks }) {
  const { t } = useTranslation();
  const group = useRef(/** @type {HTMLDivElement | null} */ (null));
  const { runs, isEmpty } = useRuns(id, layer, marks);
  const [stop, setStop] = useState(0);
  const [busy, setBusy] = useState(/** @type {object | null} */ (null));
  if (isEmpty) {
    return (
      <p role="note" className="no-words">
        {t('edit.noWords')}
      </p>
    );
  }
  if (runs.length === 0) return null;
  const current = Math.min(stop, runs.length - 1);

  const onKeyDown = (/** @type {import('react').KeyboardEvent} */ event) => {
    const steps = /** @type {Record<string, number>} */ ({
      ArrowDown: current + 1,
      ArrowRight: current + 1,
      ArrowUp: current - 1,
      ArrowLeft: current - 1,
      Home: 0,
      End: runs.length - 1,
    });
    const next = steps[event.key];
    if (next === undefined || !runs[next]) return;
    event.preventDefault();
    setStop(next);
    const button = group.current?.children[next];
    if (button instanceof HTMLElement) button.focus();
  };
  return (
    <div
      ref={group}
      role="group"
      aria-label={t('edit.words', { page: layer.position })}
      onKeyDown={onKeyDown}
    >
      {runs.map((run, index) => (
        <button
          key={run.area.join()}
          type="button"
          className="page-words"
          style={placeStyle(layer, run.space)}
          tabIndex={index === current ? 0 : -1}
          aria-label={t('edit.changeWords', { words: run.text })}
          aria-busy={busy === run}
          onFocus={() => setStop(index)}
          onClick={() => {
            setBusy(run);
            void openWords(id, layer, run).finally(() => setBusy(null));
          }}
        />
      ))}
    </div>
  );
}
