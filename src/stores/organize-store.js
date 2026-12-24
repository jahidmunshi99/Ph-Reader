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
 * @typedef {import('../services/native/marks.js').Mark['rect']} Rect
 * @typedef {import('../services/stamps/settings.js').Stamp} Stamp
 *
 * @typedef {object} Tool The tool that has the bar for itself. Nothing changes in the document before
 *   the person agrees.
 * @property {number} id The document.
 * @property {number} page Lasting number of the page on the screen when it was taken. The tool works
 *   on that when no page is chosen.
 * @property {import('../services/pdf/view.js').Zoom} zoom How large the pages were before the tool
 *   showed them as wholes.
 * @property {'all' | 'chosen' | 'same'} scope Which pages get it: all, the chosen ones, or those that
 *   have it already.
 *
 * @typedef {Tool & { kind: 'crop', whole: Rect, turns: number, margins: Margins }} CropTool `whole`
 *   is the space of the page that the frame is on, and `turns` how often it is turned to the right.
 * @typedef {Tool & { kind: 'stamp', draft: Stamp, isNew: boolean }} StampTool A header, page numbers
 *   or a watermark; `isNew` is false when the document has one already.
 *
 * @typedef {object} Margins What is cut off at each edge as the person sees the page, in points.
 * @property {number} top
 * @property {number} bottom
 * @property {number} left
 * @property {number} right
 *
 * @typedef {object} OrganizeState
 * @property {CropTool | StampTool | null} tool The tool in use.
 * @property {Record<number, Chosen>} chosen The choice in each document.
 * @property {{ id: number, use: 'insert' | 'replace' } | null} source The file that gives pages, while
 *   a dialog asks which ones.
 * @property {boolean} isMaking Whether a new file is being written.
 * @property {import('../services/native/call.js').ErrorCode | 'NOT_A_PICTURE' | null} problem Why the last tool failed.
 * @property {{ key: string, values: Record<string, unknown>, now?: unknown } | null} said What screen
 *   readers should say about the last change. With `now`, everybody sees it over the pages as long as
 *   the document is still like this.
 */

/** @type {Chosen} */
export const NOTHING_CHOSEN = { pages: [], anchor: null, active: null };

export const useOrganizeStore = create(
  /** @returns {OrganizeState} The first state. */
  () => ({ tool: null, chosen: {}, source: null, isMaking: false, problem: null, said: null }),
);

const { setState: set, getState: get } = useOrganizeStore;

// A closed document takes its choice with it.
useDocumentsStore.subscribe(({ documents }) => {
  const entries = Object.entries(get().chosen);
  const left = entries.filter(([id]) => documents.some((document) => document.id === Number(id)));
  if (left.length < entries.length) set({ chosen: Object.fromEntries(left) });
});

/**
 * Changes something of the tool in use.
 *
 * @template {CropTool | StampTool} Kind
 * @param {Partial<Kind>} change What is different.
 */
export function changeTool(change) {
  set(({ tool }) => ({ tool: tool && { ...tool, ...change } }));
}

/**
 * Changes something of the header, page numbers or watermark that is being made.
 *
 * @param {Partial<Stamp>} change What is different.
 */
export function changeDraft(change) {
  set(({ tool }) =>
    tool?.kind === 'stamp'
      ? { tool: { ...tool, draft: /** @type {Stamp} */ ({ ...tool.draft, ...change }) } }
      : {},
  );
}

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
