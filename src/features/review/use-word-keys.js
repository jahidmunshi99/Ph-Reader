/**
 * @file Lets the keyboard choose words in the page area: Enter begins, the arrow keys go to another
 * word or line, with Shift they choose more, Esc ends.
 */
import { useEffect } from 'react';
import { useDocumentsStore } from '../../stores/documents-store.js';
import { useOrganizeStore } from '../../stores/organize-store.js';
import { useRedactStore } from '../../stores/redact-store.js';
import { useReviewStore } from '../../stores/review-store.js';
import { useWindowStore } from '../../stores/window-store.js';
import { markWords } from '../protect/redact-actions.js';
import { isWordTool, markChosenWords } from './review-actions.js';
import { chooseFirstWord, moveChoice, STEPS } from './word-keys.js';

/**
 * Listens to the keys. A key that does nothing here still scrolls or turns pages.
 *
 * @param {import('react').RefObject<HTMLElement | null>} area The scrolling page area.
 */
export function useWordKeys(area) {
  useEffect(() => {
    const element = area.current;
    if (!element) return undefined;
    const onKeyDown = (/** @type {KeyboardEvent} */ event) => {
      if (event.target !== element || event.ctrlKey || event.metaKey || event.altKey) return;
      if (!handle(element, event)) return;
      event.preventDefault();
      // The viewer would turn the page.
      event.stopImmediatePropagation();
    };
    // Before the listeners of the viewer and of the marks.
    element.addEventListener('keydown', onKeyDown, { capture: true });
    return () => element.removeEventListener('keydown', onKeyDown, { capture: true });
  }, [area]);
}

/**
 * Does what a key asks for.
 *
 * @param {HTMLElement} element The page area.
 * @param {KeyboardEvent} event The key.
 * @returns {boolean} True when it was for the words.
 */
function handle(element, { key, shiftKey }) {
  const step = STEPS[key];
  if (step) return moveChoice(element, step, shiftKey);
  const selection = window.getSelection();
  const hasChoice = selection !== null && !selection.isCollapsed;
  if (key === 'Escape' && hasChoice) {
    selection.removeAllRanges();
    return true;
  }
  if (key !== 'Enter') return false;
  const { workspace } = useWindowStore.getState();
  const { tool } = useReviewStore.getState();
  const redactTool = workspace === 'protect' ? useRedactStore.getState().tool : null;
  if (hasChoice) {
    if (workspace === 'review' && isWordTool(tool)) void markChosenWords(tool);
    else if (redactTool === 'text') markWords();
    else return false;
    return true;
  }
  // Other tools use this key to put something on the page, and the hand chooses no words.
  const isBusy =
    (tool !== null && !isWordTool(tool)) ||
    redactTool === 'area' ||
    useOrganizeStore.getState().tool !== null ||
    useDocumentsStore.getState().tool === 'hand';
  return !isBusy && chooseFirstWord(element);
}
