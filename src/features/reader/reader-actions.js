/**
 * @file Lets the commands reach the document on the screen. The page area registers its viewer here
 * while it is shown.
 */
import { activeDocument, useDocumentsStore } from '../../stores/documents-store.js';
import { currentTab } from '../../stores/tabs.js';

/** @typedef {import('../../services/pdf/viewer.js').Viewer} Viewer */

/** @type {Viewer | null} */
let current = null;

/**
 * Makes a viewer the one that commands act on.
 *
 * @param {Viewer} viewer The viewer on the screen.
 * @returns {() => void} Takes it back.
 */
export function registerViewer(viewer) {
  current = viewer;
  return () => {
    if (current === viewer) current = null;
  };
}

/**
 * Does something with the document on the screen, when there is one.
 *
 * @param {(viewer: Viewer) => void} action What to do.
 */
export function withViewer(action) {
  if (current) action(current);
}

/**
 * Finds the document on the screen.
 *
 * @returns {import('../../stores/documents-store.js').OpenDocument | null} The document when its
 *   pages can be seen.
 */
export function shownDocument() {
  if (typeof currentTab() !== 'number') return null;
  const document = activeDocument(useDocumentsStore.getState());
  return document?.state === 'ready' ? document : null;
}

/**
 * Goes to a heading.
 *
 * @param {import('../../services/pdf/outline.js').Section} section The heading with its pages.
 */
export function goToSection({ destination, from }) {
  withViewer((viewer) => {
    if (from && destination) viewer.showDestination(from, destination);
    else if (from) viewer.showPage(from);
  });
}
