/**
 * @file The search in documents: what is looked for, what was found and which match is current.
 */
import { create } from 'zustand';
import { logProblem } from '../services/native/log.js';
import { activeDocument, showDocument, useDocumentsStore } from './documents-store.js';

/**
 * @typedef {import('../services/pdf/search.js').Found} Found
 * @typedef {{ id: number, index: number }} Place A match of a document, from 0.
 *
 * @typedef {object} SearchState
 * @property {string} query What is typed.
 * @property {boolean} isExact Whether capital letters and accents matter.
 * @property {boolean} isWholeWord Whether only whole words count.
 * @property {boolean} isEverywhere Whether all open documents are searched.
 * @property {Record<number, Found>} found What was found in each document.
 * @property {boolean} isSearching Whether more can come.
 * @property {Place | null} current The current match.
 * @property {number} asked Grows whenever the person asks for the search field.
 */

/** @type {SearchState} */
export const INITIAL_SEARCH = {
  query: '',
  isExact: false,
  isWholeWord: false,
  isEverywhere: false,
  found: {},
  isSearching: false,
  current: null,
  asked: 0,
};

export const useSearchStore = create(() => INITIAL_SEARCH);

const { setState: set, getState: get } = useSearchStore;

let running = new AbortController();

/** Enter that was pressed before anything was found. @type {1 | -1 | null} */
let waitingStep = null;

// Matches are on pages by their position, so they are wrong when the pages change.
useDocumentsStore.subscribe(({ documents }, before) => {
  if (documents === before.documents) return;
  for (const { id, revision } of documents) {
    const known = before.documents.find((document) => document.id === id);
    if (!known || known.revision === revision || !get().found[id]) continue;
    set(({ found, current }) => ({
      found: Object.fromEntries(Object.entries(found).filter(([key]) => Number(key) !== id)),
      current: current?.id === id ? null : current,
    }));
  }
});

/** Counts a wish for the search field, which then takes the focus. */
export function askForSearch() {
  set((state) => ({ asked: state.asked + 1 }));
}

/**
 * Changes what is looked for. The search starts again.
 *
 * @param {Partial<Pick<SearchState, 'query' | 'isExact' | 'isWholeWord' | 'isEverywhere'>>} change
 *   What is different.
 */
export function changeSearch(change) {
  waitingStep = null;
  const isOnlyWider = Object.keys(change).join() === 'isEverywhere';
  set(isOnlyWider ? change : { ...change, found: {}, current: null });
  void search();
}

/**
 * Lists the documents that are searched, in the order of their tabs.
 *
 * @returns {number[]} Their numbers.
 */
export function searchedDocuments() {
  const state = useDocumentsStore.getState();
  const active = activeDocument(state);
  const wanted = get().isEverywhere ? state.documents : active ? [active] : [];
  return wanted.filter((document) => document.state === 'ready').map(({ id }) => id);
}

/**
 * Searches every document that was not searched yet. Call it again when another document is shown.
 *
 * @returns {Promise<void>} Resolves at the end, or when another search begins.
 */
export async function search() {
  running.abort();
  running = new AbortController();
  const { signal } = running;
  const { query, isExact, isWholeWord } = get();
  const pageCounts = new Map(
    useDocumentsStore.getState().documents.map(({ id, pageCount }) => [id, pageCount]),
  );
  const missing = searchedDocuments().filter(
    (id) => (get().found[id]?.searched ?? 0) < (pageCounts.get(id) ?? 0),
  );
  if (query.trim() === '' || missing.length === 0) {
    set({ isSearching: false });
    return;
  }
  set({ isSearching: true });
  try {
    const { searchDocument } = await import('../services/pdf/search.js');
    for (const id of missing) {
      if (signal.aborted) return;
      const keep = (/** @type {Found} */ found) => {
        set((state) => ({ found: { ...state.found, [id]: found } }));
        // Going backwards needs all matches, so that waits for the end.
        if (waitingStep === 1) moveToMatch(1);
      };
      await searchDocument(id, query, { isExact, isWholeWord }, keep, signal);
    }
  } catch (error) {
    await logProblem('search', error);
  }
  if (signal.aborted) return;
  set({ isSearching: false });
  if (waitingStep) moveToMatch(waitingStep);
}

/**
 * Makes a match the current one and shows its document.
 *
 * @param {Place} place Which one.
 */
export function showMatch(place) {
  set({ current: place });
  if (useDocumentsStore.getState().activeId !== place.id) showDocument(place.id);
}

/**
 * Goes to the next match or the one before, around the end. The first time it begins at the page
 * on the screen.
 *
 * @param {1 | -1} step The direction.
 */
export function moveToMatch(step) {
  const { found, current, isSearching } = get();
  const places = searchedDocuments().flatMap((id) =>
    (found[id]?.matches ?? []).map((match, index) => ({ id, index, page: match.page })),
  );
  waitingStep = places.length === 0 && isSearching ? step : null;
  if (places.length === 0) return;
  const at = places.findIndex(({ id, index }) => id === current?.id && index === current.index);
  let next = at + step;
  if (at === -1) {
    const { id: here, view } = activeDocument(useDocumentsStore.getState()) ?? {};
    const page = view?.page ?? 1;
    next =
      step > 0
        ? places.findIndex((place) => place.id === here && place.page >= page)
        : places.findLastIndex((place) => place.id === here && place.page <= page);
    // Nothing on this side: the first or last one of all.
    if (next === -1) next = step > 0 ? 0 : -1;
  }
  const place = places.at(next % places.length);
  if (place) showMatch({ id: place.id, index: place.index });
}
