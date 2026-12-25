/**
 * @file The digital signatures of the open documents, and which one is looked at.
 */
import { create } from 'zustand';
import { logProblem } from '../services/native/log.js';
import { readSignatures } from '../services/native/signatures.js';
import { useDocumentsStore } from './documents-store.js';
import { passwordOf } from './loading.js';
import { openPanel, openWorkspace, useWindowStore } from './window-store.js';

/**
 * @typedef {import('../services/native/signatures.js').Signatures} Signatures
 *
 * @typedef {object} Checked
 * @property {'reading' | 'ready' | 'failed'} state How far it is.
 * @property {Signatures | null} found What was found, when it is ready.
 * @property {string | null} problem Code of the error, when it failed.
 * @property {number | null} chosen Which signature is open in the list.
 *
 * @typedef {object} SignaturesState
 * @property {boolean} isOpen Whether Protect shows the signatures in place of the marks.
 * @property {Record<number, Checked>} checked What is known of each document.
 * @property {number[]} closedNotices Documents whose message about signatures was closed.
 */

/** @type {SignaturesState} */
export const INITIAL_SIGNATURES = { isOpen: false, checked: {}, closedNotices: [] };

export const useSignaturesStore = create(() => INITIAL_SIGNATURES);

const { setState: set, getState: get } = useSignaturesStore;

useDocumentsStore.subscribe(({ documents }, before) => {
  if (documents === before.documents) return;
  const open = new Set(documents.map(({ id }) => String(id)));
  const { checked } = get();
  const left = Object.entries(checked).filter(([id]) => open.has(id));
  if (left.length < Object.keys(checked).length) set({ checked: Object.fromEntries(left) });
});

/**
 * Hides the message that a document is signed.
 *
 * @param {number} id The document.
 */
export function closeSignedNotice(id) {
  set(({ closedNotices }) => ({ closedNotices: [...closedNotices, id] }));
}

/** Opens the panel with the signatures in Protect, or closes it when it is shown. */
export function toggleSignatures() {
  const { tab, workspace, panel } = useWindowStore.getState();
  const isShown = get().isOpen && tab === 'workspace' && workspace === 'protect' && panel === null;
  openWorkspace('protect');
  openPanel(null);
  set({ isOpen: !isShown });
}

/**
 * Checks the signatures of a document, once. After a problem it tries again.
 *
 * @param {number} id The document.
 * @returns {Promise<void>} Resolves when the answer is in the store.
 */
export async function checkSignatures(id) {
  const known = get().checked[id];
  if (known && known.state !== 'failed') return;
  const patch = (/** @type {Checked} */ now) =>
    set(({ checked }) => ({ checked: { ...checked, [id]: now } }));
  patch({ state: 'reading', found: null, problem: null, chosen: null });
  /** @type {Checked} */
  let now;
  try {
    const found = await readSignatures(id, passwordOf(id));
    const chosen = found.signatures.length > 0 ? 0 : null;
    now = { state: 'ready', found, problem: null, chosen };
  } catch (error) {
    const problem = /** @type {{ code?: string }} */ (error).code ?? 'INTERNAL';
    now = { state: 'failed', found: null, problem, chosen: null };
    void logProblem('signatures', error);
  }
  // It can have been closed meanwhile.
  if (get().checked[id]) patch(now);
}

/**
 * Opens a signature in the list, which is also outlined on its page.
 *
 * @param {number} id The document.
 * @param {number | null} chosen Which one, or null for none.
 */
export function chooseSignature(id, chosen) {
  const known = get().checked[id];
  if (known) set(({ checked }) => ({ checked: { ...checked, [id]: { ...known, chosen } } }));
}
