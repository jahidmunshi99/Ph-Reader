/**
 * @file What is chosen in Organize: the pages of each document, and what the tools are doing.
 */
import { create } from 'zustand';
import { useDocumentsStore } from './documents-store.js';

/**
 * @typedef {object} Chosen By lasting page numbers, so that it stays right when pages move.
 * @property {number[]} pages The chosen pages, in any order.
 * @property {number | null} anchor Where a range begins that the person makes with Shift.
 * @property {number | null} active The page that the arrow keys move from.
 *
 * @typedef {object} OrganizeState
 * @property {Record<number, Chosen>} chosen The choice in each document.
 * @property {{ id: number, use: 'insert' | 'replace' } | null} source The file that gives pages, while
 *   a dialog asks which ones.
 * @property {boolean} isMaking Whether a new file is being written.
 * @property {import('../services/native/call.js').ErrorCode | null} problem Why the last tool failed.
 * @property {{ key: string, values: Record<string, unknown> } | null} said What screen readers should say about the
 *   last change.
 */

/** @type {Chosen} */
export const NOTHING_CHOSEN = { pages: [], anchor: null, active: null };

export const useOrganizeStore = create(
  /** @returns {OrganizeState} The first state. */
  () => ({ chosen: {}, source: null, isMaking: false, problem: null, said: null }),
);

const { setState: set, getState: get } = useOrganizeStore;

// A closed document takes its choice with it.
useDocumentsStore.subscribe(({ documents }) => {
  const entries = Object.entries(get().chosen);
  const left = entries.filter(([id]) => documents.some((document) => document.id === Number(id)));
  if (left.length < entries.length) set({ chosen: Object.fromEntries(left) });
});

/**
 * Changes which pages are chosen.
 *
 * @param {number} id The document.
 * @param {Partial<Chosen>} change What is different.
 */
export function choosePages(id, change) {
  set(({ chosen }) => ({
    chosen: { ...chosen, [id]: { ...(chosen[id] ?? NOTHING_CHOSEN), ...change } },
  }));
}
