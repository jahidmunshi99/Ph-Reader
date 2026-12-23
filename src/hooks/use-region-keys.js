/**
 * @file F6 and Shift+F6 move between the parts of the window.
 */
import { useEffect } from 'react';

const FOCUSABLE =
  'button:not([tabindex="-1"]):not(:disabled), input:not([tabindex="-1"]):not(:disabled), [tabindex="0"]';

/**
 * Moves the focus to the next element with `data-region`, in the order of the page. A region gets
 * the focus on itself when Tab stops there, otherwise on its first control. One without controls needs
 * `tabIndex={-1}`.
 */
export function useRegionKeys() {
  useEffect(() => {
    const onKeyDown = (/** @type {KeyboardEvent} */ event) => {
      if (event.key !== 'F6' || document.querySelector('[role="dialog"]')) return;
      event.preventDefault();
      const regions = [...document.querySelectorAll('[data-region]')];
      const now = regions.findIndex((region) => region.contains(document.activeElement));
      const step = event.shiftKey ? -1 : 1;
      const start = now === -1 && event.shiftKey ? 0 : now;
      const next = regions[(start + step + regions.length) % regions.length];
      const target = next?.matches(FOCUSABLE) ? next : (next?.querySelector(FOCUSABLE) ?? next);
      if (target instanceof HTMLElement) target.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
