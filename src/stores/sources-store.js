/**
 * @file Files that are open only to take pages from them. They have no tab. A file stays open as long
 * as a dialog or a document uses it.
 */
import { create } from 'zustand';
import { pickSources } from '../services/native/new-files.js';
import { answerPassword, freeFile, loadFile, NOT_LOADED } from './loading.js';

/**
 * @typedef {import('./loading.js').Loaded & { id: number, name: string, size: number }} SourceFile
 */

export const useSourcesStore = create(() => /** @type {Record<number, SourceFile>} */ ({}));

const { setState: set, getState: get } = useSourcesStore;

/**
 * Changes what is known about a file. Does nothing when it was closed meanwhile.
 *
 * @param {number} id The file.
 * @param {Partial<SourceFile>} change What is different.
 */
function patch(id, change) {
  set((state) => (state[id] ? { [id]: { ...state[id], ...change } } : {}));
}

/**
 * Lets the person choose files and opens them.
 *
 * @param {boolean} isSeveral Whether more than one can be chosen.
 * @returns {Promise<{ ids: number[], failures: import('./documents-store.js').Opened['failures'] }>}
 *   Their numbers, empty when the person cancelled, and the files that cannot be opened.
 * @throws {import('../services/native/call.js').NativeError} When the dialog cannot be shown.
 */
export async function openSources(isSeveral) {
  const { documents, failures } = await pickSources(isSeveral);
  for (const file of documents) {
    set({ [file.id]: { ...NOT_LOADED, ...file } });
    void loadFile(
      file,
      (change) => patch(file.id, change),
      () => file.id in get(),
    );
  }
  return { ids: documents.map(({ id }) => id), failures };
}

/**
 * Tries a password.
 *
 * @param {number} id The file.
 * @param {string} password What the person typed.
 */
export function unlockSource(id, password) {
  // First, because the answer can come at once.
  patch(id, { state: 'opening' });
  answerPassword(id, password);
}

/**
 * Closes files.
 *
 * @param {readonly number[]} ids Their numbers.
 */
export function closeSources(ids) {
  const open = ids.filter((id) => id in get());
  if (open.length === 0) return;
  set(Object.fromEntries(Object.entries(get()).filter(([id]) => !ids.includes(Number(id)))), true);
  for (const id of open) freeFile(id);
}
