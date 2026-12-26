/**
 * @file The open documents: how far each one is, how it is shown, and which one is active. The PDF
 * data itself stays in `services/pdf/engine.js`.
 */
import { create } from 'zustand';
import { pickDocuments, startDocuments } from '../services/native/documents.js';
import { logProblem } from '../services/native/log.js';
import { firstView } from '../services/pdf/view.js';
import { answerPassword, freeFile, loadEngine, loadFile, NOT_LOADED } from './loading.js';
import { findLastPage, leaveDocument, rememberDocument } from './recent-store.js';
import { useSettingsStore } from './settings-store.js';
import { INITIAL_WINDOW, openForms, openWorkspace, useWindowStore } from './window-store.js';

/**
 * @typedef {import('../services/pdf/view.js').View} View
 * @typedef {import('../services/native/documents.js').Opened} Opened
 *
 * @typedef {object} Shown
 * @property {number} id Number from the native side.
 * @property {string} name File name.
 * @property {number} size Bytes.
 * @property {number} revision Grows whenever its pages are others or in another order.
 * @property {View} view How it is shown.
 *
 * @typedef {import('./loading.js').Loaded & Shown} OpenDocument
 *
 * @typedef {object} DocumentsState
 * @property {OpenDocument[]} documents In the order of their tabs.
 * @property {number | null} activeId The one that is shown.
 * @property {Opened['failures']} failures Files that could not be opened, until the person closes
 *   the message.
 * @property {'select' | 'hand'} tool What dragging on a page does.
 * @property {boolean} isFocusColumn Whether everything beside the pages is darker.
 * @property {boolean} isQuickJumpOpen Whether the box for going to a page or heading is open.
 */

/** @type {DocumentsState} */
export const INITIAL_DOCUMENTS = {
  documents: [],
  activeId: null,
  failures: [],
  tool: 'select',
  isFocusColumn: false,
  isQuickJumpOpen: false,
};

/** Milliseconds on a page before it is written down. */
const STAYED = 1000;

export const useDocumentsStore = create(() => INITIAL_DOCUMENTS);

const { setState: set, getState: get } = useDocumentsStore;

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
 * Tells a component when the pages of a document change.
 *
 * @param {number} id The document, or a file that only gives pages, which never change.
 * @returns {number} Another number after every change.
 */
export function useRevision(id) {
  return useDocumentsStore(
    (state) => state.documents.find((document) => document.id === id)?.revision ?? 0,
  );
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
  const before = get().documents.find((item) => item.id === id);
  set((state) => ({
    documents: state.documents.map((item) =>
      item.id === id ? { ...item, view: { ...item.view, ...change } } : item,
    ),
  }));
  if (before?.state === 'ready' && change.page && change.page !== before.view.page) {
    waitToLeave(id);
  }
}

/** What waits to write down the page of a document. @type {Map<number, ReturnType<typeof setTimeout>>} */
const leaving = new Map();

/**
 * Writes down the page of a document when the person stays there, so that it is known also after a
 * crash.
 *
 * @param {number} id The document.
 */
function waitToLeave(id) {
  clearTimeout(leaving.get(id));
  leaving.set(
    id,
    setTimeout(() => void leave(id), STAYED),
  );
}

/**
 * Writes down the page of a document.
 *
 * @param {number} id The document.
 */
async function leave(id) {
  clearTimeout(leaving.get(id));
  leaving.delete(id);
  const document = get().documents.find((item) => item.id === id);
  if (document?.state === 'ready') await leaveDocument(id, document.view.page);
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
  const view = firstView(useSettingsStore.getState().settings);
  set((state) => ({
    documents: [
      ...state.documents,
      ...added.map((file) => ({
        ...NOT_LOADED,
        ...file,
        revision: 0,
        view,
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
  const find = () => get().documents.find((item) => item.id === id);
  const lastPage = await findLastPage(id);
  await loadFile(
    file,
    (change) => {
      // The file can have fewer pages than the last time.
      if (change.state === 'ready' && lastPage) {
        changeView(id, { page: Math.min(lastPage, change.pageCount ?? 1) });
      }
      patch(id, change);
    },
    () => find() !== undefined,
  );
  const document = find();
  if (document?.state === 'ready') void rememberDocument(document);
}

/** @type {Promise<[typeof import('../services/pdf/engine.js'), typeof import('../services/pdf/arranged.js')]> | null} */
let arranging = null;

/**
 * Loads what arranges pages. Everybody waits for the same promise, because a browser may finish two
 * imports in any order, and an older order of the pages would then replace a newer one.
 *
 * @returns {NonNullable<typeof arranging>} The modules.
 */
function loadArranging() {
  arranging ??= Promise.all([loadEngine(), import('../services/pdf/arranged.js')]);
  return arranging;
}

/**
 * Shows the pages of a document in another order. The place on the screen stays, or goes to where the
 * change was made.
 *
 * @param {number} id The document.
 * @param {Parameters<typeof import('../services/pdf/engine.js').arrangePdf>[1]} pages The order.
 * @param {number} [show] Lasting number of a page to go to.
 * @returns {Promise<void>} Resolves when it is shown.
 */
export async function arrangeDocument(id, pages, show) {
  const [{ arrangePdf }, { pageAt, positionOf }] = await loadArranging();
  const document = get().documents.find((item) => item.id === id);
  const result = document && arrangePdf(id, pages);
  if (!result) return;
  const { before, after } = result;
  const pageCount = after.numPages;
  const { page, place } = document.view;
  // Without its page the one that took its place is shown.
  const follow = (/** @type {number} */ position) =>
    positionOf(after, pageAt(before, position).page) ?? Math.min(position, pageCount);
  const wanted = show === undefined ? null : positionOf(after, show);
  const view = wanted
    ? { ...document.view, page: wanted, place: null }
    : {
        ...document.view,
        page: follow(page),
        place:
          place && positionOf(after, pageAt(before, place.page).page)
            ? { ...place, page: follow(place.page) }
            : null,
      };
  patch(id, { pageCount, revision: document.revision + 1, view });
}

/**
 * Tries a password. When it does not fit, the document asks again.
 *
 * @param {number} id The document.
 * @param {string} password What the person typed.
 */
export function givePassword(id, password) {
  const document = get().documents.find((item) => item.id === id);
  if (document?.state !== 'locked') return;
  // First, because the answer can come at once.
  patch(id, { state: 'opening' });
  answerPassword(id, password);
}

/**
 * Remembers that a document has another file now, because it was saved there.
 *
 * @param {number} id The document.
 * @param {{ name: string, size: number }} file The name of the file and its size in bytes.
 */
export function renameDocument(id, { name, size }) {
  patch(id, { name, size });
}

/**
 * Shows a document. From Home it goes to Read; another workspace stays as it is.
 *
 * @param {number} id The document.
 */
export function showDocument(id) {
  set({ activeId: id, isQuickJumpOpen: false });
  const { workspace, isForms } = useWindowStore.getState();
  if (isForms) openForms();
  else openWorkspace(workspace === 'home' ? 'read' : workspace);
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
  const written = leave(id);
  const left = documents.filter((item) => item.id !== id);
  const neighbour = left[index] ?? left[index - 1] ?? null;
  set({ documents: left, activeId: activeId === id ? (neighbour?.id ?? null) : activeId });
  if (left.length === 0 && useWindowStore.getState().tab === 'workspace') {
    openWorkspace(INITIAL_WINDOW.workspace);
  }
  // The native side finds the page by the open file.
  void written.then(() => freeFile(id));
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
