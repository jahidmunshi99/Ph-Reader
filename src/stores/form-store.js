/**
 * @file The forms of the open documents: their fields, and how they are shown while they are filled
 * in. What the person types is with the other changes, in `edits-store.js`.
 */
import { create } from 'zustand';
import { logProblem } from '../services/native/log.js';
import { readFields } from '../services/pdf/forms.js';
import { useDocumentsStore } from './documents-store.js';
import { loadEngine } from './loading.js';
import { useWindowStore } from './window-store.js';

/**
 * @typedef {import('../services/pdf/forms.js').Field} Field
 * @typedef {'all' | 'empty' | 'missing'} Filter
 *
 * @typedef {object} FormState
 * @property {Record<number, Field[]>} fields The fields of each document that was looked at.
 * @property {boolean} isHighlighted Whether the fields have a colour on the pages.
 * @property {boolean} isListOpen Whether the list of fields is shown.
 * @property {Filter} filter Which fields the list shows.
 * @property {string | null} current The key of the field that was used last.
 * @property {string | null} wanted The key of the field that gets the focus once it is drawn.
 * @property {number | null} checkedId The document whose empty required fields are shown as mistakes.
 */

/** @type {FormState} */
export const INITIAL_FORM = {
  fields: {},
  isHighlighted: true,
  isListOpen: true,
  filter: 'all',
  current: null,
  wanted: null,
  checkedId: null,
};

export const useFormStore = create(() => INITIAL_FORM);

const { setState: set, getState: get } = useFormStore;

useDocumentsStore.subscribe(({ documents, activeId }, before) => {
  if (activeId !== before.activeId) set({ current: null, wanted: null, checkedId: null });
  if (documents === before.documents) return;
  const open = new Set(documents.map(({ id }) => String(id)));
  const entries = Object.entries(get().fields);
  const left = entries.filter(([id]) => open.has(id));
  if (left.length < entries.length) set({ fields: Object.fromEntries(left) });
});

/**
 * Reads the fields of a document, the first time that they are needed. A form that cannot be read has
 * none.
 *
 * @param {number} id The document.
 */
export async function loadFields(id) {
  if (get().fields[id]) return;
  const { getPdf } = await loadEngine();
  const pdf = getPdf(id);
  if (!pdf) return;
  /** @type {Field[]} */
  let found = [];
  try {
    found = await readFields(pdf);
  } catch (error) {
    if (getPdf(id)) void logProblem('form', error);
  }
  if (getPdf(id)) set(({ fields }) => ({ fields: { ...fields, [id]: found } }));
}

/**
 * Tells if the tools for forms are shown.
 *
 * @returns {boolean} True while a form can be filled in.
 */
export function useIsForms() {
  return useWindowStore(({ tab, isForms }) => tab === 'workspace' && isForms);
}
