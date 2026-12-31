/**
 * @file Writes words on a page. The box becomes a mark when the person leaves it.
 */
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { complete, sizeOf, topLeft, uprightRect } from '../../services/marks/geometry.js';
import { letterStyle, LINE_HEIGHT, measure, PADDING } from '../../services/marks/text.js';
import { changeMark, edit } from '../../stores/edits-store.js';
import { selectMark, useReviewStore } from '../../stores/review-store.js';
import { emptyWords, missingSign, useLetters, withWords } from '../edit/words-actions.js';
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
  const letters = useLetters(mark);
  const missing = missingSign(text, letters);
  const sign = missing && !missing.isPossible ? missing.sign : null;
  const { turns } = mark;

  const close = (/** @type {boolean} */ isKept) => {
    isDone.current = true;
    useReviewStore.setState({ newTextBox: null });
    selectMark(isKept ? mark.id : null);
  };
  const finish = () => {
    // Words that cannot be written stay here, so that they are not lost.
    if (isDone.current || sign) return;
    const isEmpty = text.trim() === '';
    if (mark.replaces) {
      // An own font that the person put away stays away.
      const isOwn = isNew || mark.own !== undefined;
      if (isEmpty && !isNew) emptyWords(id, mark);
      else if (text !== mark.text) {
        const words = withWords(mark, isEmpty ? '' : text, isOwn ? letters : null);
        if (isNew) edit(id, { type: 'add', mark: words });
        else changeMark(id, words);
      }
      close(!isEmpty && (!isNew || text !== mark.text));
      return;
    }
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
  // Replaced words are written in a similar font, which can be wider than their own.
  const width = mark.replaces
    ? Math.max(before.width, widthOf(mark, text)) + mark.fontSize
    : before.width;
  const rect = uprightRect(topLeft(mark.rect, turns), width, height, turns);
  const scaled = (/** @type {number} */ size) => `calc(${size}px * var(--total-scale-factor))`;
  return (
    <div className="text-editor" style={placeStyle(layer, rect)}>
      <textarea
        ref={focusOnce}
        value={text}
        aria-label={t(mark.replaces ? 'edit.oldWords' : 'review.textBoxWords')}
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
          ...(mark.replaces && { whiteSpace: 'pre', backgroundColor: mark.replaces.paper }),
        }}
      />
      <p id="text-box-help" role={sign ? 'alert' : undefined}>
        {sign
          ? t('review.foreignSign', { sign })
          : missing && mark.replaces?.hasFont
            ? t('edit.otherFont', { sign: missing.sign })
            : t('review.textBoxHelp')}
      </p>
    </div>
  );
}

/**
 * Measures the field for words that replace others.
 *
 * @param {Mark} mark The words.
 * @param {string} text What is written now.
 * @returns {number} The width of the longest line, with the free space beside it.
 */
function widthOf(mark, text) {
  const widths = text.split('\n').map((line) => measure(line, mark.fontSize, mark));
  return Math.max(...widths) + 2 * PADDING;
}

/**
 * Moves the focus into the field when it appears.
 *
 * @param {HTMLTextAreaElement | null} field The field.
 */
function focusOnce(field) {
  field?.focus({ preventScroll: true });
}
