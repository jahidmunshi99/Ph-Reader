/**
 * @file The open documents: how far each one is, how it is shown, and which one is active. The PDF
 * data itself stays in `services/pdf/engine.js`.
 */
import { create } from 'zustand';
import { closeDocumentFile, pickDocuments, startDocuments } from '../services/native/documents.js';
import { logProblem } from '../services/native/log.js';
import { FIRST_VIEW } from '../services/pdf/view.js';
import { rememberDocument } from './recent-store.js';
import { INITIAL_WINDOW, openWorkspace, useWindowStore } from './window-store.js';

/**
 * @typedef {import('../services/pdf/view.js').View} View
 * @typedef {import('../services/native/documents.js').Opened} Opened
 * @typedef {import('../services/pdf/engine.js').OpenErrorCode} OpenErrorCode
 *
 * @typedef {object} OpenDocument
 * @property {number} id Number from the native side.
 * @property {string} name File name.
 * @property {number} size Bytes.
 * @property {'opening' | 'locked' | 'ready' | 'failed'} state How far it is. `locked` waits for a
 *   password.
 * @property {boolean} isPasswordWrong Whether the last password did not fit.
 * @property {boolean} isProtected Whether it needed a password.
 * @property {OpenErrorCode | null} problem Why it failed.
 * @property {number} pageCount Pages; 0 until it is ready.
 * @property {boolean} mayComment Whether its author allows comments.
 * @property {boolean} mayEdit Whether its author allows changes of the pages.
 * @property {View} view How it is shown.
 *
 * @typedef {object} DocumentsState
 * @property {OpenDocument[]} documents In the order of their tabs.
 * @property {number | null} activeId The one that is shown.
 * @property {Opened['failures']} failures Files that could not be opened, until the person closes
 *   the message.
 * @property {'select' | 'hand'} tool What dragging on a page does.
 * @property {boolean} isNavigatorOpen Whether the headings and small pages are shown.
 * @property {boolean} isFocusColumn Whether everything beside the pages is darker.
 * @property {boolean} isQuickJumpOpen Whether the box for going to a page or heading is open.
 */

/** @type {DocumentsState} */
export const INITIAL_DOCUMENTS = {
  documents: [],
  activeId: null,
  failures: [],
  tool: 'select',
  isNavigatorOpen: false,
  isFocusColumn: false,
  isQuickJumpOpen: false,
};

export const useDocumentsStore = create(() => INITIAL_DOCUMENTS);

const { setState: set, getState: get } = useDocumentsStore;

/** Functions that take the password, for the documents that wait for one. */
const passwordTakers = new Map();

/**
 * Passwords of the open documents. Saving needs them again. They are forgotten when the document is
 * closed and never written down.
 *
 * @type {Map<number, string>}
 */
const passwords = new Map();

// PDF.js is large, so it is loaded with the first document and not with the window.
const loadEngine = () => import('../services/pdf/engine.js');

/**
 * Finds the active document.
 *
 * @param {DocumentsState} state The state.
 * @returns {OpenDocument | null} The document, or null when none is open.
 */
export function activeDocument(state) {
  return state.documents.find(({ id }) => id === state.activeId) ?? null;
}

/**
 * Changes what is known about one document. Does nothing when it was closed meanwhile.
 *
 * @param {number} id The document.
 * @param {Partial<OpenDocument>} change What is different.
 */
function patch(id, change) {
  set((state) => ({
    documents: state.documents.map((item) => (item.id === id ? { ...item, ...change } : item)),
  }));
}

/**
 * Remembers how a document is shown.
 *
 * @param {number} id The document.
 * @param {Partial<View>} change What is different.
 */
export function changeView(id, change) {
  set((state) => ({
    documents: state.documents.map((item) =>
      item.id === id ? { ...item, view: { ...item.view, ...change } } : item,
    ),
  }));
}

/** Lets the person choose files and opens them. */
export async function openFiles() {
  try {
    addDocuments(await pickDocuments());
  } catch (error) {
    await logProblem('open', error);
  }
}

/** Opens the files that the app was started with. */
export async function openStartFiles() {
  try {
    addDocuments(await startDocuments());
  } catch (error) {
    await logProblem('open', error);
  }
}

/**
 * Adds a tab for every file and shows the last one. A file that is open already is only shown.
 *
 * @param {Opened} opened Answer of the native side.
 */
export function addDocuments({ documents, failures }) {
  const last = documents.at(-1);
  const known = new Set(get().documents.map(({ id }) => id));
  const added = documents.filter(({ id }, index) => {
    const isFirst = documents.findIndex((item) => item.id === id) === index;
    return isFirst && !known.has(id);
  });
  if (failures.length > 0) set({ failures });
  if (!last) return;
  set((state) => ({
    documents: [
      ...state.documents,
      ...added.map((file) => ({
        ...file,
        state: /** @type {const} */ ('opening'),
        isPasswordWrong: false,
        isProtected: false,
        problem: null,
        pageCount: 0,
        mayComment: false,
        mayEdit: false,
        view: FIRST_VIEW,
      })),
    ],
  }));
  showDocument(last.id);
  for (const file of added) void load(file);
}

/**
 * Reads a document until it can be shown.
 *
 * @param {{ id: number, size: number }} file The open file.
 */
async function load(file) {
  const { id } = file;
  const fail = (/** @type {unknown} */ error) => {
    const code = /** @type {{ code?: OpenErrorCode }} */ (error).code ?? 'PDF_UNREADABLE';
    patch(id, { state: 'failed', problem: code });
    const cause = error instanceof Error ? (error.cause ?? error) : error;
    void logProblem(`document (${code})`, cause);
  };
  try {
    const { mayComment, mayEdit, openPdf } = await loadEngine();
    if (!get().documents.some((item) => item.id === id)) return;
    const pdf = await openPdf(file, {
      password: (give, isWrong) => {
        passwordTakers.set(id, give);
        patch(id, { state: 'locked', isPasswordWrong: isWrong, isProtected: true });
      },
      lost: fail,
    });
    patch(id, {
      state: 'ready',
      pageCount: pdf.numPages,
      mayComment: await mayComment(pdf),
      mayEdit: await mayEdit(pdf),
    });
    const document = get().documents.find((item) => item.id === id);
    if (document) void rememberDocument(document);
  } catch (error) {
    fail(error);
  }
}

/**
 * Tries a password. When it does not fit, the document asks again.
 *
 * @param {number} id The document.
 * @param {string} password What the person typed.
 */
export function givePassword(id, password) {
  const give = passwordTakers.get(id);
  if (!give) return;
  passwordTakers.delete(id);
  passwords.set(id, password);
  patch(id, { state: 'opening' });
  give(password);
}

/**
 * Gives the password of an open document.
 *
 * @param {number} id The document.
 * @returns {string | null} The password, or null when it has none.
 */
export function passwordOf(id) {
  return passwords.get(id) ?? null;
}

/**
 * Remembers that a document has another file now, because it was saved there.
 *
 * @param {number} id The document.
 * @param {string} name Name of the file.
 */
export function renameDocument(id, name) {
  patch(id, { name });
}

/**
 * Shows a document. From Home it goes to Read; another workspace stays as it is.
 *
 * @param {number} id The document.
 */
export function showDocument(id) {
  set({ activeId: id, isQuickJumpOpen: false });
  const { workspace } = useWindowStore.getState();
  openWorkspace(workspace === 'home' ? 'read' : workspace);
}

/**
 * Closes a document and shows its neighbour, or Home when it was the last one.
 *
 * @param {number} id The document.
 */
export function closeDocument(id) {
  const { documents, activeId } = get();
  const index = documents.findIndex((item) => item.id === id);
  if (index === -1) return;
  const left = documents.filter((item) => item.id !== id);
  const neighbour = left[index] ?? left[index - 1] ?? null;
  set({ documents: left, activeId: activeId === id ? (neighbour?.id ?? null) : activeId });
  if (left.length === 0 && useWindowStore.getState().tab === 'workspace') {
    openWorkspace(INITIAL_WINDOW.workspace);
  }
  passwordTakers.delete(id);
  passwords.delete(id);
  const free = async () => {
    const { closePdf } = await loadEngine();
    await closePdf(id);
    await closeDocumentFile(id);
  };
  free().catch((error) => logProblem('close', error));
}

/** Hides the message about files that could not be opened. */
export function closeFailures() {
  set({ failures: [] });
}

/**
 * Chooses what dragging on a page does.
 *
 * @param {DocumentsState['tool']} tool Select text, or move the page.
 */
export function setTool(tool) {
  set({ tool });
}

/** Shows or hides the headings and small pages. */
export function toggleNavigator() {
  set((state) => ({ isNavigatorOpen: !state.isNavigatorOpen }));
}

/** Makes everything beside the pages darker, or normal again. */
export function toggleFocusColumn() {
  set((state) => ({ isFocusColumn: !state.isFocusColumn }));
}

/**
 * Opens or closes the box for going to a page or heading.
 *
 * @param {boolean} isQuickJumpOpen Whether it is open.
 */
export function setQuickJump(isQuickJumpOpen) {
  set({ isQuickJumpOpen });
}
