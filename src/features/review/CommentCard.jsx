/**
 * @file One comment with its answers. The chosen one shows everything that can be done with it.
 */
import {
  ArrowUpRight,
  Circle,
  FileQuestion,
  Highlighter,
  MessageSquare,
  Minus,
  Move,
  Pencil,
  PenLine,
  Square,
  Stamp,
  StickyNote,
  Strikethrough,
  Trash2,
  Type,
  Underline,
} from 'lucide-react';
import { useState } from 'react';
import { Button as AriaButton } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { usePlatform } from '../../app/platform.js';
import { Button, IconButton, LinkButton } from '../../components/common/Button.jsx';
import { SegmentedChoice } from '../../components/common/Choice.jsx';
import { complete, isMovable } from '../../services/marks/geometry.js';
import { isOwn, newId } from '../../services/marks/replay.js';
import { changeMark, edit } from '../../stores/edits-store.js';
import {
  MARKER_COLORS,
  PEN_COLORS,
  selectMark,
  setStyle,
  WIDTHS,
} from '../../stores/review-store.js';
import { classNames } from '../../utils/class-names.js';
import { formatOpened } from '../../utils/format-opened.js';
import { withViewer } from '../reader/reader-actions.js';
import { authorName, focusFrame, removeMark } from './review-actions.js';

/** @typedef {import('../../services/native/marks.js').Mark} Mark */

/** @type {Record<Mark['kind'], import('lucide-react').LucideIcon>} */
const ICONS = {
  highlight: Highlighter,
  underline: Underline,
  strikeThrough: Strikethrough,
  note: StickyNote,
  textBox: Type,
  drawing: PenLine,
  rectangle: Square,
  ellipse: Circle,
  line: Minus,
  arrow: ArrowUpRight,
  stamp: Stamp,
  other: MessageSquare,
  hidden: FileQuestion,
};

/**
 * Draws a comment.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {Mark} props.mark The mark with its comment.
 * @param {boolean} props.isActive Whether it is the chosen one.
 * @param {boolean} props.isWriting Whether its comment is being written.
 * @param {boolean} props.mayChange Whether the document allows changes.
 * @param {string} props.draft An answer that was not sent yet.
 * @param {(text: string) => void} props.onDraft Keeps it.
 * @returns {import('react').JSX.Element} The card.
 */
export function CommentCard({ id, mark, isActive, isWriting, mayChange, draft, onDraft }) {
  const { t } = useTranslation();
  const { kind, page, author, created, text, replies, isResolved } = mark;
  const Icon = ICONS[kind];
  const name = author || t('review.nobody');
  if (kind === 'hidden') {
    return (
      <div className="rounded-notification border border-warning-base bg-warning-soft p-3">
        <p className="flex gap-2 font-semibold">
          <Icon size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-warning-base" />
          {t('review.readOnly', { page })}
        </p>
        <p>{t('review.readOnlyText')}</p>
      </div>
    );
  }
  const show = () => {
    selectMark(mark.id);
    withViewer((viewer) => viewer.showMark(mark));
  };
  const isMine = isOwn(mark);
  const mayEdit = mayChange && isMine && !mark.isLocked;
  const isWritingHere = isWriting && mayEdit && kind !== 'textBox';
  // The way to choose it: everything above the answers.
  const head = (
    <>
      <span className="flex items-center gap-2">
        <Avatar name={name} />
        <span className="min-w-0 truncate font-semibold">{name}</span>
        <span className="shrink-0 text-small text-secondary">
          <When created={created} page={page} />
        </span>
        <span className="ml-auto shrink-0 text-secondary">
          <Icon size={16} aria-hidden="true" />
          {(text || isActive) && <span className="sr-only">{t(`review.kind.${kind}`)}</span>}
        </span>
      </span>
      {!isWritingHere && text && (
        <span className="block pl-8 break-words whitespace-pre-wrap">{text}</span>
      )}
      {!isActive && (
        <span className="flex items-center gap-1.5 pl-8 text-small text-secondary">
          {!text && t(`review.kind.${kind}`)}
          {replies.length > 0 && (
            <>
              <MessageSquare size={14} aria-hidden="true" />
              {t('review.replies', { count: replies.length })}
            </>
          )}
          <span className={classNames('ml-auto', isResolved && 'font-semibold text-success-base')}>
            {t(isResolved ? 'review.isResolved' : 'review.isOpen')}
          </span>
        </span>
      )}
    </>
  );
  return (
    <article
      data-active={isActive || undefined}
      className={classNames(
        'rounded-notification border bg-surface-raised',
        isActive
          ? 'border-accent-base shadow-[inset_4px_0_0_var(--accent-base)]'
          : 'border-line-divider [content-visibility:auto] [contain-intrinsic-size:auto_5rem]',
      )}
    >
      <AriaButton
        onPress={show}
        aria-expanded={isActive}
        className="focus-ring flex w-full flex-col gap-1.5 rounded-notification p-3 text-left -outline-offset-2"
      >
        {head}
      </AriaButton>
      {isActive && (
        <div className="flex flex-col gap-2.5 px-3 pb-3 pl-11">
          {isWritingHere && (
            <Writer
              label={t('review.writeLabel')}
              placeholder={t('review.write')}
              first={text}
              button={t('saving.save')}
              isFocused
              onSend={(words) => {
                if (words !== text) {
                  edit(id, { type: 'setText', id: mark.id, text: words, at: now() });
                }
                selectMark(mark.id);
              }}
              onCancel={() => selectMark(mark.id)}
            />
          )}
          {mayEdit && !isWriting && (
            <LinkButton
              onPress={() => {
                withViewer((viewer) => viewer.showMark(mark));
                selectMark(mark.id, true);
              }}
            >
              <Pencil size={14} aria-hidden="true" className="mr-1.5" />
              {t(
                kind === 'textBox'
                  ? 'review.editWords'
                  : text
                    ? 'review.editComment'
                    : 'review.addComment',
              )}
            </LinkButton>
          )}
          {replies.map((reply) => (
            <div key={reply.id} className="flex flex-col gap-1">
              <p className="flex items-center gap-2">
                <Avatar name={reply.author || t('review.nobody')} />
                <span className="min-w-0 truncate font-semibold">
                  {reply.author || t('review.nobody')}
                </span>
                <span className="shrink-0 text-small text-secondary">
                  <When created={reply.created} />
                </span>
                {mayChange && isOwn(reply) && (
                  <IconButton
                    name={t('review.removeReply')}
                    icon={Trash2}
                    className="ml-auto size-6"
                    onPress={() =>
                      edit(id, { type: 'removeReply', id: mark.id, replyId: reply.id })
                    }
                  />
                )}
              </p>
              <p className="pl-8 break-words whitespace-pre-wrap">{reply.text}</p>
            </div>
          ))}
          {mayChange && !isWritingHere && (
            <Writer
              label={t('review.replyLabel', { name })}
              placeholder={t('review.reply')}
              first={draft}
              button={t('review.send')}
              onChange={onDraft}
              onSend={(words) => {
                if (!words) return;
                const reply = { id: newId(), author: authorName(), created: now(), text: words };
                edit(id, { type: 'addReply', id: mark.id, reply });
              }}
            />
          )}
          {mayEdit && <Look id={id} mark={mark} />}
          {mayChange && (
            <div className="flex items-center gap-1">
              {mayEdit && isMovable(mark) && (
                <IconButton
                  name={t('review.move')}
                  icon={Move}
                  onPress={() => {
                    show();
                    focusFrame(mark.id);
                  }}
                />
              )}
              {!mark.isLocked && (
                <IconButton
                  name={t('review.remove')}
                  icon={Trash2}
                  onPress={() => removeMark(id, mark.id)}
                />
              )}
              <span className="ml-auto">
                <LinkButton
                  onPress={() =>
                    edit(id, {
                      type: 'setResolved',
                      id: mark.id,
                      isResolved: !isResolved,
                      author: authorName(),
                      at: now(),
                      stateId: newId(),
                    })
                  }
                >
                  {t(isResolved ? 'review.reopen' : 'review.resolve')}
                </LinkButton>
              </span>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

/**
 * Gives the time as it is written into the file.
 *
 * @returns {string} The time.
 */
function now() {
  return new Date().toISOString();
}

/**
 * A field for a comment or an answer.
 *
 * @param {object} props
 * @param {string} props.label Its spoken name.
 * @param {string} props.placeholder What to write.
 * @param {string} props.first What is in it at the beginning.
 * @param {string} props.button Words on the button that sends it.
 * @param {boolean} [props.isFocused] Whether the person can write at once.
 * @param {(text: string) => void} [props.onChange] Called on every change.
 * @param {(text: string) => void} props.onSend Takes what was written.
 * @param {() => void} [props.onCancel] Called by Esc.
 * @returns {import('react').JSX.Element} The field.
 */
function Writer({ label, placeholder, first, button, isFocused, onChange, onSend, onCancel }) {
  const { t } = useTranslation();
  const { os } = usePlatform();
  const [text, setText] = useState(first);
  const change = (/** @type {string} */ next) => {
    setText(next);
    onChange?.(next);
  };
  const send = () => {
    onSend(text.trim());
    change('');
  };
  return (
    <div className="flex flex-col gap-1">
      <textarea
        ref={isFocused ? focusOnce : undefined}
        aria-label={label}
        placeholder={placeholder}
        value={text}
        rows={1}
        onChange={(event) => change(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            send();
          } else if (event.key === 'Escape') {
            event.stopPropagation();
            change('');
            onCancel?.();
          }
        }}
        className="min-h-8 w-full resize-none rounded-control border border-line-control bg-surface-raised px-2.5 py-1.5 text-primary outline-2 -outline-offset-1 outline-transparent select-text [field-sizing:content] placeholder:text-secondary focus:border-accent-base focus:outline-accent-base"
      />
      {(text || onCancel) && (
        <div className="flex items-center gap-2">
          <p className="flex-1 text-small text-secondary">
            {t(os === 'macos' ? 'review.sendHintMac' : 'review.sendHint')}
          </p>
          <Button look="soft" size="toolbar" onPress={send}>
            {button}
          </Button>
        </div>
      )}
    </div>
  );
}

/**
 * Moves the focus into a field when it appears.
 *
 * @param {HTMLTextAreaElement | null} field The field.
 */
function focusOnce(field) {
  field?.focus();
}

/**
 * Chooses the colour of a mark and the width of its lines. The next marks look the same.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {Mark} props.mark The mark.
 * @returns {import('react').JSX.Element} The choices.
 */
function Look({ id, mark }) {
  const { t } = useTranslation();
  const isMarker = mark.kind === 'highlight' || mark.kind === 'note';
  const colors = isMarker ? MARKER_COLORS : PEN_COLORS;
  const hasWidth = ['drawing', 'rectangle', 'ellipse', 'line', 'arrow'].includes(mark.kind);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div role="radiogroup" aria-label={t('review.color')} className="flex gap-1">
        {colors.map((color) => (
          <AriaButton
            key={color}
            render={(props) => (
              <button {...props} role="radio" aria-checked={mark.color === color} />
            )}
            aria-label={t(`review.colors.${color}`)}
            onPress={() => {
              if (mark.kind !== 'textBox' && mark.kind !== 'stamp') {
                setStyle({ [isMarker ? 'marker' : 'pen']: color });
              }
              changeMark(id, { ...mark, color });
            }}
            className="focus-ring grid size-6 place-content-center rounded-full"
          >
            <span
              className={classNames(
                'size-4.5 rounded-full border forced-color-adjust-none',
                mark.color === color
                  ? 'border-surface-raised outline-2 outline-accent-base'
                  : 'border-line-control',
              )}
              style={{ backgroundColor: color }}
            />
          </AriaButton>
        ))}
      </div>
      {hasWidth && (
        <SegmentedChoice
          name={t('review.width')}
          value={String(mark.width)}
          options={WIDTHS.map((width) => ({
            value: String(width),
            label: t(`review.widths.${width}`),
          }))}
          onChange={(value) => {
            const width = Number(value);
            setStyle({ width });
            changeMark(id, complete({ ...mark, width }));
          }}
        />
      )}
    </div>
  );
}

/**
 * Writes when a comment was made and on which page.
 *
 * @param {object} props
 * @param {string} props.created The time; can be empty.
 * @param {number} [props.page] The page.
 * @returns {string} The words.
 */
function When({ created, page }) {
  const { t } = useTranslation();
  const time = created && formatOpened(new Date(created), new Date(), t('app.dateLocale'));
  if (page === undefined) return time;
  return time ? t('review.at', { time, page }) : t('review.onPage', { page });
}

/** How many colours there are for people, in `tokens.css`. */
const PERSON_COLORS = 5;

/**
 * A circle with the first letters of a name. The same name always has the same colour.
 *
 * @param {object} props
 * @param {string} props.name The name.
 * @returns {import('react').JSX.Element} The circle.
 */
function Avatar({ name }) {
  const words = name.split(/[\s._-]+/).filter(Boolean);
  const letters = [words[0], words.length > 1 ? words.at(-1) : undefined]
    // By what people see as one letter, which in Bengali can be several signs.
    .map((word) => (word ? [...new Intl.Segmenter().segment(word)][0]?.segment : ''))
    .join('');
  const sum = [...name].reduce((total, sign) => total + (sign.codePointAt(0) ?? 0), 0);
  return (
    <span
      aria-hidden="true"
      style={{ backgroundColor: `var(--person-${(sum % PERSON_COLORS) + 1})` }}
      className="grid size-6 shrink-0 place-content-center rounded-full text-badge font-bold text-window-close-sign uppercase"
    >
      {letters}
    </span>
  );
}
