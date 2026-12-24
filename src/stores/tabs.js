/**
 * @file The row of tabs: the documents in the order they were opened, then Settings. Home and
 * Tools stand before them and are no tabs that can be closed.
 */
import {
  activeDocument,
  closeDocument,
  showDocument,
  useDocumentsStore,
} from './documents-store.js';
import { closeSettings, openSettings, useWindowStore } from './window-store.js';

/** @typedef {number | 'settings'} TabId A document's number, or Settings. */

/**
 * Lists the open tabs.
 *
 * @returns {TabId[]} From left to right.
 */
function listTabs() {
  const documents = useDocumentsStore.getState().documents.map(({ id }) => id);
  return useWindowStore.getState().isSettingsOpen ? [...documents, 'settings'] : documents;
}

/**
 * Tells which tab is shown.
 *
 * @returns {TabId | null} The tab, or null on Home, on Tools and in a workspace without a document.
 */
export function currentTab() {
  const { tab, workspace } = useWindowStore.getState();
  if (tab === 'settings') return 'settings';
  if (tab === 'tools') return null;
  return workspace === 'home' ? null : (activeDocument(useDocumentsStore.getState())?.id ?? null);
}

/**
 * Tells if there is a tab to go to.
 *
 * @returns {boolean} False when no tab is open.
 */
export function hasTabs() {
  return listTabs().length > 0;
}

/**
 * Shows a tab.
 *
 * @param {TabId} id Which one.
 */
function showTab(id) {
  if (id === 'settings') openSettings();
  else showDocument(id);
}

/**
 * Goes along the tabs and starts again at the end.
 *
 * @param {1 | -1} step To the right or to the left.
 */
export function moveToTab(step) {
  const tabs = listTabs();
  const current = currentTab();
  const from = current === null ? (step > 0 ? -1 : 0) : tabs.indexOf(current);
  const next = tabs[(from + step + tabs.length) % tabs.length];
  if (next !== undefined) showTab(next);
}

/** Closes the tab that is shown. */
export function closeCurrentTab() {
  const current = currentTab();
  if (current === 'settings') closeSettings();
  else if (current !== null) closeDocument(current);
}
