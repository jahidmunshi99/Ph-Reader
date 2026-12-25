/**
 * @file What is typed in the Properties panel, for each document, and saving it as a new file. It stays
 * while another document or panel is shown.
 */
import { create } from 'zustand';
import { logProblem } from '../services/native/log.js';
import { describeDocument } from '../services/native/properties.js';
import { describePacket } from '../services/pdf/packet.js';
import { addDocuments, useDocumentsStore } from './documents-store.js';
import { sourceOf, startEdits } from './edits-store.js';
import { expectPassword, passwordOf } from './loading.js';

/**
 * @typedef {import('../services/pdf/facts.js').Facts} Facts
 * @typedef {(typeof WORDS)[number]} Word
 *
 * @typedef {object} Draft
 * @property {Record<Word, string>} words What is in the fields.
 * @property {boolean} isWriting Whether the new file is being made.
 * @property {string | null} problem Code of the error, when it was not made.
 */

/** What a person can change, in the order of the panel. */
export const WORDS = /** @type {const} */ (['title', 'author', 'subject', 'keywords']);

export const usePropertiesStore = create(() => /** @type {Record<number, Draft>} */ ({}));

const { setState: set, getState: get } = usePropertiesStore;

useDocumentsStore.subscribe(({ documents }, before) => {
  if (documents === before.documents) return;
  const open = new Set(documents.map(({ id }) => String(id)));
  const entries = Object.entries(get());
  const left = entries.filter(([id]) => open.has(id));
  if (left.length < entries.length) set(Object.fromEntries(left), true);
});

/**
 * Changes a draft, when it is still there.
 *
 * @param {number} id The document.
 * @param {Partial<Draft>} change What is different.
 */
function patch(id, change) {
  set((state) => (state[id] ? { [id]: { ...state[id], ...change } } : {}));
}

/**
 * Begins to change the description of a document.
 *
 * @param {number} id The document.
 * @param {Facts} facts What it says now.
 */
export function startDescribing(id, { title, author, subject, keywords }) {
  const words = { title, author, subject, keywords };
  set({ [id]: { words, isWriting: false, problem: null } });
}

/**
 * Forgets what was typed.
 *
 * @param {number} id The document.
 */
export function stopDescribing(id) {
  const left = Object.entries(get()).filter(([key]) => key !== String(id));
  set(Object.fromEntries(left), true);
}

/**
 * Takes what is typed in one field.
 *
 * @param {number} id The document.
 * @param {Word} word Which field.
 * @param {string} text Its text.
 */
export function typeWord(id, word, text) {
  const draft = get()[id];
  if (draft && !draft.isWriting) patch(id, { words: { ...draft.words, [word]: text } });
}

/**
 * Finds what was changed.
 *
 * @param {Draft} draft What is typed.
 * @param {Facts} facts What the document says.
 * @returns {import('../services/pdf/packet.js').Description} Only the words that are different.
 */
export function changedWords({ words }, facts) {
  const changed = WORDS.filter((word) => words[word].trim() !== facts[word]);
  return Object.fromEntries(changed.map((word) => [word, words[word].trim()]));
}

/**
 * Asks where to save, makes the new file with everything that was changed in the document, and opens it.
 *
 * @param {number} id The document.
 * @param {Facts} facts What it says now.
 * @param {string} name Suggested name of the new file.
 */
export async function saveDescription(id, facts, name) {
  const draft = get()[id];
  if (!draft || draft.isWriting) return;
  patch(id, { isWriting: true, problem: null });
  try {
    await startEdits(id);
    const changed = changedWords(draft, facts);
    const at = new Date().toISOString();
    const packet = facts.packet === null ? null : describePacket(facts.packet, changed, at);
    const password = passwordOf(id);
    const opened = await describeDocument(await sourceOf(id), { ...changed, packet, at }, name);
    const made = opened.documents[0];
    if (made) {
      // The new file has the same one.
      if (password !== null) expectPassword(made.id, password);
      stopDescribing(id);
      addDocuments(opened);
      return;
    }
  } catch (error) {
    patch(id, { problem: /** @type {{ code?: string }} */ (error).code ?? 'INTERNAL' });
    void logProblem('properties', error);
  }
  patch(id, { isWriting: false });
}
