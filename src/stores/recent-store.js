/**
 * @file The files that were opened last, as Home shows them.
 */
import { create } from 'zustand';
import { NativeError } from '../services/native/call.js';
import { logProblem } from '../services/native/log.js';
import {
  clearRecentFiles,
  listRecent,
  locateRecentFile,
  openRecentFile,
  rememberRecent,
} from '../services/native/recent.js';
import { addDocuments } from './documents-store.js';
import { useSettingsStore } from './settings-store.js';

/**
 * @typedef {import('../services/native/recent.js').RecentFile} RecentFile
 *
 * @typedef {object} RecentState
 * @property {RecentFile[] | null} files The files, the newest first, or null until they are read.
 */

export const useRecentStore = create(() => /** @type {RecentState} */ ({ files: null }));

const { setState: set } = useRecentStore;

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
 * @param {number} id The open document.
 * @param {{ pageCount: number, isProtected: boolean }} about What is known about it.
 */
export async function rememberDocument(id, about) {
  const { rememberFiles, showPreviews } = useSettingsStore.getState().settings;
  if (!rememberFiles) return;
  await change(async () => {
    /** @type {string[]} */
    let previews = [];
    if (showPreviews && !about.isProtected) {
      const { getThumbnail } = await import('../services/pdf/thumbnails.js');
      const { signal } = new AbortController();
      const wanted = PREVIEW_PAGES.filter((page) => page <= about.pageCount);
      const drawn = await Promise.all(wanted.map((page) => getThumbnail(id, page, signal)));
      previews = drawn.filter((picture) => picture !== null);
    }
    await rememberRecent(id, { ...about, previews });
  });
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
