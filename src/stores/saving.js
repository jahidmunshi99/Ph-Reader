/**
 * @file Saves and closes documents, and asks first where something could be lost: before the
 * original file is changed, and before changes are thrown away.
 */
import { create } from 'zustand';
import { closeDocument, showDocument, useDocumentsStore } from './documents-store.js';
import {
  dropChanges,
  hasChanges,
  startEdits,
  useEditsStore,
  writeDocument,
} from './edits-store.js';
import { forgetAllWork, hasKeptWork } from './recovery-store.js';
import { currentTab } from './tabs.js';
import { closeSettings, showDialog } from './window-store.js';

/**
 * @typedef {'save' | 'copy' | 'drop' | 'discard' | 'cancel'} Answer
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
 * original. For a signed document it asks whether to give the changes up or to make a copy.
 *
 * @param {number} id The document.
 * @returns {Promise<boolean>} True when nothing is left that is not on the disk.
 */
export async function saveChanges(id) {
  if (!hasChanges(id)) return true;
  if (useEditsStore.getState()[id]?.mayReplace) return writeDocument(id, false);
  const answer = await ask('save', id);
  if (answer === 'drop') {
    dropChanges(id);
    return true;
  }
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
 * Tells if something has to be done before the window closes: asking about changes, or removing kept
 * work, which would be offered as if the app had crashed.
 *
 * @returns {boolean} True when the window must wait.
 */
export function mustSettle() {
  return hasKeptWork() || useDocumentsStore.getState().documents.some(({ id }) => hasChanges(id));
}

/**
 * Asks about the changes of every document, one after the other. When all are settled, nothing of them
 * stays kept.
 *
 * @returns {Promise<boolean>} True when the window can be closed.
 */
export async function settleAll() {
  // One question at a time, also when the person closes the window twice.
  if (useQuestionStore.getState().question) return false;
  for (const { id } of useDocumentsStore.getState().documents) {
    if (!(await settle(id))) return false;
  }
  await forgetAllWork();
  return true;
}
