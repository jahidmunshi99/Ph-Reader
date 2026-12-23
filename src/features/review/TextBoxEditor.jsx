/**
 * @file Writes words on a page. The box becomes a mark when the person leaves it.
 */
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { complete, sizeOf, topLeft, uprightRect } from '../../services/marks/geometry.js';
import { foreignSign, letterStyle, LINE_HEIGHT, PADDING } from '../../services/marks/text.js';
import { changeMark, edit } from '../../stores/edits-store.js';
import { selectMark, useReviewStore } from '../../stores/review-store.js';
import { placeStyle } from './on-page.js';

/** @typedef {import('../../services/native/marks.js').Mark} Mark */

/**
 * Draws the field.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {Mark} props.mark The text box.
 * @param {import('../../services/pdf/mark-layers.js').MarkLayer} props.layer Its page.
 * @param {boolean} props.isNew Whether it is not in the document yet.
 * @returns {import('react').JSX.Element} The field.
 */
export function TextBoxEditor({ id, mark, layer, isNew }) {
  const { t } = useTranslation();
  const [text, setText] = useState(mark.text);
  const isDone = useRef(false);
  const sign = foreignSign(text);
  const { turns } = layer;

  const close = (/** @type {boolean} */ isKept) => {
    isDone.current = true;
    useReviewStore.setState({ newTextBox: null });
    selectMark(isKept ? mark.id : null);
  };
  const finish = () => {
    // Words that cannot be written stay here, so that they are not lost.
    if (isDone.current || sign) return;
    const isEmpty = text.trim() === '';
    const after = isEmpty ? mark : complete({ ...mark, text });
    if (isNew && !isEmpty) edit(id, { type: 'add', mark: after });
    else if (!isNew && isEmpty) edit(id, { type: 'remove', id: mark.id });
    else if (!isNew && text !== mark.text) changeMark(id, after);
    close(!isEmpty);
  };

  // As high as its words, and at least as high as the person drew it.
  const preview = complete({ ...mark, text });
  const [before, after] = [sizeOf(mark.rect, turns), sizeOf(preview.rect, turns)];
  const height = Math.max(isNew ? before.height : 0, after.height);
  const rect = uprightRect(topLeft(mark.rect, turns), before.width, height, turns);
  const scaled = (/** @type {number} */ size) => `calc(${size}px * var(--total-scale-factor))`;
  return (
    <div className="text-editor" style={placeStyle(layer, rect)}>
      <textarea
        ref={focusOnce}
        value={text}
        aria-label={t('review.textBoxWords')}
        aria-invalid={sign !== null}
        aria-describedby="text-box-help"
        spellCheck={false}
        onChange={(event) => setText(event.target.value)}
        onBlur={finish}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            close(!isNew);
          } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
            finish();
          }
        }}
        style={{
          ...letterStyle(mark),
          fontSize: scaled(mark.fontSize),
          lineHeight: LINE_HEIGHT,
          padding: scaled(PADDING),
          color: mark.color,
        }}
      />
      <p id="text-box-help" role={sign ? 'alert' : undefined}>
        {sign ? t('review.foreignSign', { sign }) : t('review.textBoxHelp')}
      </p>
    </div>
  );
}

/**
 * Moves the focus into the field when it appears.
 *
 * @param {HTMLTextAreaElement | null} field The field.
 */
function focusOnce(field) {
  field?.focus({ preventScroll: true });
}
