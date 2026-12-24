/**
 * @file The places that the person has marked for redaction. They are only plans: nothing is taken out
 * before a new file is made, and they are gone when the document is closed.
 */
import { create } from 'zustand';
import { newId } from '../services/marks/replay.js';
import { useDocumentsStore } from './documents-store.js';
import { useWindowStore } from './window-store.js';

/**
 * @typedef {import('../services/native/marks.js').Mark['rect']} Rect
 *
 * @typedef {object} RedactMark
 * @property {string} id Its name.
 * @property {number} page The lasting number of its page.
 * @property {Rect[]} rects The places, in the units of the page. Words can be on more than one line.
 * @property {string | null} text The words, or null for an area.
 *
 * @typedef {object} AlsoRemoved What goes besides the marked places.
 * @property {boolean} comments Comments that lie on them.
 * @property {boolean} metadata The title, author and the like of the document.
 * @property {boolean} hidden Hidden layers and unseen text on all pages.
 *
 * @typedef {object} Report What came of the last redaction.
 * @property {number} id The new document.
 * @property {string} name Its name.
 * @property {RedactMark[]} marks What was marked.
 * @property {AlsoRemoved} also What else was asked for.
 * @property {boolean} isSigned Whether the original has a digital signature.
 * @property {boolean} isWanted Whether the person wants to see it in any case.
 * @property {import('../services/native/redaction.js').Removed} removed What was taken out.
 *
 * @typedef {object} RedactState
 * @property {'text' | 'area' | null} tool The tool that is in use.
 * @property {Record<number, RedactMark[]>} marks The marks of each document.
 * @property {string | null} selectedId The chosen mark.
 * @property {AlsoRemoved} also What else is removed.
 * @property {boolean} isListOpen Whether the list is shown.
 * @property {Report | null} report The last result, until it was read.
 */

/** @type {RedactState} */
export const INITIAL_REDACT = {
  tool: null,
  marks: {},
  selectedId: null,
  also: { comments: true, metadata: true, hidden: true },
  isListOpen: true,
  report: null,
};

export const useRedactStore = create(() => INITIAL_REDACT);

const { setState: set } = useRedactStore;

useDocumentsStore.subscribe(({ documents, activeId }, before) => {
  if (activeId !== before.activeId) set({ tool: null, selectedId: null });
  if (documents === before.documents) return;
  const open = new Set(documents.map(({ id }) => String(id)));
  set(({ marks }) => {
    const kept = Object.entries(marks).filter(([id]) => open.has(id));
    return kept.length === Object.keys(marks).length ? {} : { marks: Object.fromEntries(kept) };
  });
});
useWindowStore.subscribe((state, before) => {
  if (state.workspace !== before.workspace) set({ tool: null, selectedId: null });
});

/** @type {RedactMark[]} */
const NONE = [];

/**
 * Lists the marks of a document.
 *
 * @param {RedactState} state The store.
 * @param {number | undefined} id The document.
 * @returns {RedactMark[]} The marks, by when they were made.
 */
export function marksOf(state, id) {
  return (id !== undefined && state.marks[id]) || NONE;
}

/**
 * Adds marks. One that covers the same place as another is left out.
 *
 * @param {number} id The document.
 * @param {Omit<RedactMark, 'id'>[]} added The marks.
 */
export function addMarks(id, added) {
  set((state) => {
    const known = marksOf(state, id);
    const keyOf = (/** @type {Omit<RedactMark, 'id'>} */ { page, rects }) =>
      `${page}:${rects.flat().map(Math.round).join()}`;
    const keys = new Set(known.map(keyOf));
    const fresh = added.filter((mark) => !keys.has(keyOf(mark)) && keys.add(keyOf(mark)));
    const marks = fresh.map((mark) => ({ ...mark, id: newId() }));
    return { marks: { ...state.marks, [id]: [...known, ...marks] } };
  });
}

/**
 * Puts a mark in another place.
 *
 * @param {number} id The document.
 * @param {string} markId The mark.
 * @param {Rect} rect Its place.
 */
export function placeRedactMark(id, markId, rect) {
  set((state) => ({
    marks: {
      ...state.marks,
      [id]: marksOf(state, id).map((mark) =>
        mark.id === markId ? { ...mark, rects: [rect] } : mark,
      ),
    },
  }));
}

/**
 * Takes marks away.
 *
 * @param {number} id The document.
 * @param {string} [markId] One mark; without it all of them.
 */
export function removeMarks(id, markId) {
  set((state) => ({
    selectedId: null,
    marks: {
      ...state.marks,
      [id]: markId ? marksOf(state, id).filter((mark) => mark.id !== markId) : [],
    },
  }));
}
