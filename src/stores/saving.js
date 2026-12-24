/**
 * @file Saves and closes documents, and asks first where something could be lost: before the
 * original file is changed, and before changes are thrown away.
 */
import { create } from 'zustand';
import { closeDocument, showDocument, useDocumentsStore } from './documents-store.js';
import { hasChanges, startEdits, useEditsStore, writeDocument } from './edits-store.js';
import { currentTab } from './tabs.js';
import { closeSettings, showDialog } from './window-store.js';

/**
 * @typedef {'save' | 'copy' | 'discard' | 'cancel'} Answer
 *
 * @typedef {object} Question
 * @property {'save' | 'close'} kind How to save, or what to do with the changes before closing.
 * @property {number} id The document.
 * @property {(answer: Answer) => void} answer Takes the answer.
 */

/** The question that a dialog shows now. */
export const useQuestionStore = create(() => ({
  question: /** @type {Question | null} */ (null),
}));

/**
 * Shows a question and waits.
 *
 * @param {Question['kind']} kind What to ask.
 * @param {number} id The document.
 * @returns {Promise<Answer>} The answer.
 */
function ask(kind, id) {
  return new Promise((resolve) => {
    const answer = (/** @type {Answer} */ given) => {
      useQuestionStore.setState({ question: null });
      showDialog(null);
      resolve(given);
    };
    useQuestionStore.setState({ question: { kind, id, answer } });
    showDialog('question');
  });
}

/**
 * Saves the changes of a document. The first time it asks whether to make a copy or to replace the
 * original.
 *
 * @param {number} id The document.
 * @returns {Promise<boolean>} True when everything is on the disk.
 */
export async function saveChanges(id) {
  if (!hasChanges(id)) return true;
  if (useEditsStore.getState()[id]?.mayReplace) return writeDocument(id, false);
  const answer = await ask('save', id);
  return answer !== 'cancel' && writeDocument(id, answer === 'copy');
}

/**
 * Saves a document under another name, also without changes.
 *
 * @param {number} id The document.
 */
export async function saveCopy(id) {
  await startEdits(id);
  if (useEditsStore.getState()[id]?.state === 'ready') await writeDocument(id, true);
}

/**
 * Asks what to do with the changes of a document before it is closed.
 *
 * @param {number} id The document.
 * @returns {Promise<boolean>} True when it can be closed.
 */
async function settle(id) {
  if (!hasChanges(id)) return true;
  showDocument(id);
  const answer = await ask('close', id);
  if (answer === 'discard') return true;
  return answer === 'save' && saveChanges(id);
}

/**
 * Closes a document, after asking about its changes.
 *
 * @param {number} id The document.
 */
export async function requestClose(id) {
  if (await settle(id)) closeDocument(id);
}

/** Closes the tab that is shown. */
export function closeCurrentTab() {
  const current = currentTab();
  if (current === 'settings') closeSettings();
  else if (current !== null) void requestClose(current);
}

/**
 * Tells if any document has changes that are not saved.
 *
 * @returns {boolean} True when closing the window would lose something.
 */
export function hasUnsaved() {
  return useDocumentsStore.getState().documents.some(({ id }) => hasChanges(id));
}

/**
 * Asks about the changes of every document, one after the other.
 *
 * @returns {Promise<boolean>} True when the window can be closed.
 */
export async function settleAll() {
  // One question at a time, also when the person closes the window twice.
  if (useQuestionStore.getState().question) return false;
  for (const { id } of useDocumentsStore.getState().documents) {
    if (!(await settle(id))) return false;
  }
  return true;
}
