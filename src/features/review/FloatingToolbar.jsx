/**
 * @file The dark toolbar beside words that were just chosen (S07).
 */
import { Highlighter, MessageSquare, Strikethrough, Underline } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button, Toolbar } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { useCommandView } from '../../app/commands/use-command.js';
import { Tooltip } from '../../components/common/Tooltip.jsx';
import { useReviewStore } from '../../stores/review-store.js';
import { useWindowStore } from '../../stores/window-store.js';
import { endOfChosenWords } from './chosen-words.js';
import { markChosenWords } from './review-actions.js';

/** Height of the toolbar with the space around it. */
const NEEDED = 52;
/** Its width, to keep it inside. */
const WIDTH = 270;

/**
 * Draws the toolbar when words are chosen in Review.
 *
 * @param {object} props
 * @param {import('react').RefObject<HTMLElement | null>} props.area The scrolling page area. The
 *   toolbar stands in the element around it.
 * @returns {import('react').JSX.Element | null} The toolbar.
 */
export function FloatingToolbar({ area }) {
  const { t } = useTranslation();
  const view = useCommandView();
  const isReview = useWindowStore((state) => state.workspace === 'review');
  const tool = useReviewStore((state) => state.tool);
  const [place, setPlace] = useState(/** @type {{ left: number, top: number } | null} */ (null));
  const bar = useRef(/** @type {HTMLDivElement | null} */ (null));

  const isWanted = isReview && !tool;
  useEffect(() => {
    const element = area.current;
    if (!isWanted || !element) return undefined;
    const stop = new AbortController();
    const { signal } = stop;
    let isPressed = false;
    const update = () => {
      const end = isPressed ? null : endOfChosenWords(element);
      if (!end) {
        setPlace(null);
        return;
      }
      const box = element.getBoundingClientRect();
      const isInside = end.bottom > box.top && end.top < box.bottom;
      const hasSpaceAbove = end.top - box.top > NEEDED;
      const left = Math.min(end.left - box.left, element.clientWidth - WIDTH);
      setPlace(
        isInside
          ? {
              left: Math.max(8, left),
              top: hasSpaceAbove ? end.top - box.top - NEEDED + 4 : end.bottom - box.top + 8,
            }
          : null,
      );
    };
    document.addEventListener('selectionchange', update, { signal });
    element.addEventListener('scroll', update, { signal, passive: true });
    element.addEventListener(
      'pointerdown',
      () => {
        isPressed = true;
      },
      { signal },
    );
    window.addEventListener(
      'pointerup',
      () => {
        isPressed = false;
        // The browser finishes choosing words only after this event.
        setTimeout(update);
      },
      { signal },
    );
    window.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== '.' || !(event.ctrlKey || event.metaKey)) return;
        event.preventDefault();
        bar.current?.querySelector('button')?.focus();
      },
      { signal },
    );
    return () => {
      stop.abort();
      setPlace(null);
    };
  }, [area, isWanted]);

  if (!place || !isWanted || view('highlight').reason) return null;
  const button =
    'focus-ring state-overlay flex h-8 items-center gap-2 rounded-control px-2.5 font-semibold text-primary';
  return (
    <div ref={bar} style={place} className="absolute z-10">
      <Toolbar
        aria-label={t('review.chosenWords')}
        className="on-rail flex items-center gap-0.5 rounded-notification p-1 shadow-popover"
      >
        <Button onPress={() => void markChosenWords('highlight')} className={button}>
          <Highlighter size={16} aria-hidden="true" />
          {t('review.highlight')}
        </Button>
        {
          /** @type {const} */ (['underline', 'strikeThrough']).map((kind) => {
            const Icon = kind === 'underline' ? Underline : Strikethrough;
            return (
              <Tooltip key={kind} text={view(kind).name}>
                <Button
                  aria-label={view(kind).name}
                  onPress={() => void markChosenWords(kind)}
                  className={button}
                >
                  <Icon size={16} aria-hidden="true" />
                </Button>
              </Tooltip>
            );
          })
        }
        <Button onPress={() => void markChosenWords('highlight', true)} className={button}>
          <MessageSquare size={16} aria-hidden="true" />
          {t('review.comment')}
        </Button>
      </Toolbar>
    </div>
  );
}
