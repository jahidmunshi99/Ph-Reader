/**
 * @file The files that were opened last, as Home shows them.
 */
import { create } from 'zustand';
import { NativeError } from '../services/native/call.js';
import { logProblem } from '../services/native/log.js';
import {
  clearRecentFiles,
  lastPageOf,
  leaveAtPage,
  listRecent,
  locateRecentFile,
  openRecentFile,
  rememberRecent,
  starRecentFile,
} from '../services/native/recent.js';
import { addDocuments } from './documents-store.js';
import { useSettingsStore } from './settings-store.js';

/**
 * @typedef {import('../services/native/recent.js').RecentFile} RecentFile
 * @typedef {import('./documents-store.js').OpenDocument} OpenDocument
 *
 * @typedef {object} RecentState
 * @property {RecentFile[] | null} files The files, the newest first, or null until they are read.
 */

export const useRecentStore = create(() => /** @type {RecentState} */ ({ files: null }));

const { setState: set, getState: get } = useRecentStore;

/** Pages of a document that are drawn for its preview. */
const PREVIEW_PAGES = [1, 2];

/**
 * Does something with the list and reads it again.
 *
 * @param {() => Promise<unknown>} work What to do.
 * @returns {Promise<boolean>} False when it failed; that is in the log.
 */
async function change(work) {
  let isDone = true;
  try {
    await work();
    set({ files: await listRecent() });
  } catch (error) {
    isDone = false;
    // Without a list Home still works. The window already says when the native side is missing.
    set((state) => ({ files: state.files ?? [] }));
    const isKnown = error instanceof NativeError && error.code === 'NATIVE_UNAVAILABLE';
    if (!isKnown) await logProblem('recent', error);
  }
  return isDone;
}

/**
 * Reads the list.
 *
 * @returns {Promise<boolean>} False when it could not be read.
 */
export function loadRecent() {
  return change(async () => {});
}

/**
 * Puts an open document on the list, and adds the pictures of its first pages when they are drawn.
 *
 * @param {OpenDocument} document The document, ready to be shown.
 */
export async function rememberDocument({ id, pageCount, isProtected }) {
  const { rememberFiles, showPreviews } = useSettingsStore.getState().settings;
  await change(async () => {
    // It can be on the list from before, with a star.
    if (!rememberFiles) return;
    /** @type {string[]} */
    let previews = [];
    if (showPreviews && !isProtected) {
      const { getThumbnail } = await import('../services/pdf/thumbnails.js');
      const { signal } = new AbortController();
      const wanted = PREVIEW_PAGES.filter((page) => page <= pageCount);
      const drawn = await Promise.all(wanted.map((page) => getThumbnail(id, page, signal)));
      previews = drawn.filter((picture) => picture !== null);
    }
    await rememberRecent(id, { pageCount, isProtected, previews });
  });
}

/**
 * Finds the page at which an open document was left the last time.
 *
 * @param {number} id The open document.
 * @returns {Promise<number | null>} The page, from 1, or null to begin at the first one.
 */
export async function findLastPage(id) {
  if (!useSettingsStore.getState().settings.continueReading) return null;
  try {
    return await lastPageOf(id);
  } catch (error) {
    await logProblem('recent', error);
    return null;
  }
}

/**
 * Writes down the page of an open document. Never fails; a problem is in the log.
 *
 * @param {number} id The open document.
 * @param {number} page The page, from 1.
 */
export async function leaveDocument(id, page) {
  if (!useSettingsStore.getState().settings.continueReading) return;
  await leaveAtPage(id, page).catch((error) => logProblem('recent', error));
}

/**
 * Opens a file of the list. When it is gone, the window says so and the list shows it.
 *
 * @param {number} id Its number on the list.
 * @returns {Promise<boolean>} False when the list could not be used.
 */
export function openRecent(id) {
  return change(async () => addDocuments(await openRecentFile(id)));
}

/**
 * Finds an open document on the list.
 *
 * @param {number} documentId The open document.
 * @returns {RecentFile | undefined} The file, when it is on the list.
 */
function fileOf(documentId) {
  return get().files?.find((file) => file.documentId === documentId);
}

/**
 * Tells if an open document has a star.
 *
 * @param {number} documentId The open document.
 * @returns {boolean} Whether it has one.
 */
export function isStarred(documentId) {
  return fileOf(documentId)?.isStarred ?? false;
}

/**
 * Tells if an open document can get a star. For that its place has to be remembered.
 *
 * @param {number} documentId The open document.
 * @returns {boolean} False when it is not on the list and may not be put there.
 */
export function canStar(documentId) {
  return useSettingsStore.getState().settings.rememberFiles || fileOf(documentId) !== undefined;
}

/**
 * Gives a file of the list a star, or takes it away.
 *
 * @param {RecentFile} file The file.
 * @returns {Promise<boolean>} False when it could not be saved.
 */
export function toggleFileStar({ id, isStarred }) {
  return change(() => starRecentFile(id, !isStarred));
}

/**
 * Gives an open document a star, or takes it away. One that is not on the list, for example because
 * the list was cleared, is put there first.
 *
 * @param {OpenDocument} document The document.
 */
export async function toggleStar(document) {
  if (!fileOf(document.id)) await rememberDocument(document);
  const file = fileOf(document.id);
  if (file) await toggleFileStar(file);
}

/**
 * Lets the person find a file that was moved, and opens it.
 *
 * @param {number} id Its number on the list.
 * @returns {Promise<boolean>} False when the list could not be used.
 */
export function locateRecent(id) {
  return change(async () => addDocuments(await locateRecentFile(id)));
}

/**
 * Removes the list and its previews. The files are not touched.
 *
 * @returns {Promise<boolean>} False when it could not be removed.
 */
export function clearRecent() {
  return change(clearRecentFiles);
}
