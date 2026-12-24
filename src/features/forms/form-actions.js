/**
 * @file What can be done with a form: going to a field, clearing all of them, and saving.
 */
import { clearing, statusOf } from '../../services/forms/fields.js';
import { getPdf } from '../../services/pdf/engine.js';
import { positionOf } from '../../services/pdf/arranged.js';
import { edit, useEditsStore } from '../../stores/edits-store.js';
import { useFormStore } from '../../stores/form-store.js';
import { saveCopy } from '../../stores/saving.js';
import { withViewer } from '../reader/reader-actions.js';

/**
 * @typedef {import('../../services/pdf/forms.js').Field} Field
 * @typedef {import('../../services/pdf/forms.js').Widget} Widget
 *
 * @typedef {object} PlacedField
 * @property {Field} field The field.
 * @property {Widget} widget Its first place on the pages that are there.
 * @property {number} position Where that page is now, from 1.
 * @property {string} label What it is called; empty when its author says nothing.
 * @property {number} number Its number among all fields, from 1.
 */

/** @type {ReadonlyMap<string, readonly string[]>} */
const NOTHING = new Map();

/**
 * Gives what was filled in.
 *
 * @param {number} id The document.
 * @returns {ReadonlyMap<string, readonly string[]>} The values by the keys of the fields.
 */
export function useFieldValues(id) {
  return useEditsStore((state) => state[id]?.now.fields ?? NOTHING);
}

/**
 * Lists the fields in the order of the pages as they are now, without those on removed pages.
 *
 * @param {number} id The document.
 * @returns {PlacedField[]} The fields.
 */
export function placedFields(id) {
  const pdf = getPdf(id);
  if (!pdf) return [];
  const fields = useFormStore.getState().fields[id] ?? [];
  const labels = useEditsStore.getState()[id]?.labels;
  return fields
    .flatMap((field) => {
      const places = field.widgets
        .map((widget) => ({ field, widget, position: positionOf(pdf, widget.page) ?? 0 }))
        .filter(({ position }) => position > 0)
        .sort((a, b) => a.position - b.position);
      return places.slice(0, 1);
    })
    .sort((a, b) => a.position - b.position)
    .map((placed, index) => ({
      ...placed,
      label: labels?.get(placed.widget.id) ?? placed.field.label,
      number: index + 1,
    }));
}

/**
 * Goes to a field and gives it the focus.
 *
 * @param {PlacedField} placed The field.
 */
export function goToField({ field, widget }) {
  useFormStore.setState({ current: field.key, wanted: field.key });
  withViewer((viewer) => viewer.showMark(widget));
}

/**
 * Goes to the field after or before another one.
 *
 * @param {number} id The document.
 * @param {string} key The other one.
 * @param {1 | -1} step 1 for the next, -1 for the one before.
 * @returns {boolean} False when there is none.
 */
export function goToNeighbour(id, key, step) {
  const all = placedFields(id).filter(({ field }) => field.type !== 'signature');
  const at = all.findIndex(({ field }) => field.key === key);
  const next = at < 0 ? undefined : all[at + step];
  if (next) goToField(next);
  return next !== undefined;
}

/**
 * Lists what must change so that the form is as its author made it.
 *
 * @param {number} id The document.
 * @returns {ReturnType<typeof clearing>} The changes.
 */
export function changesToClear(id) {
  const fields = placedFields(id).map(({ field }) => field);
  return clearing(fields, useEditsStore.getState()[id]?.now.fields ?? NOTHING);
}

/**
 * Clears the form, as one step for undo.
 *
 * @param {number} id The document.
 */
export function clearForm(id) {
  const at = new Date().toISOString();
  const operations = changesToClear(id).map((change) => ({
    type: /** @type {const} */ ('field'),
    ...change,
    at,
  }));
  if (operations.length > 0) edit(id, { type: 'group', operations });
  useFormStore.setState({ checkedId: null });
}

/**
 * Lists the required fields that are empty.
 *
 * @param {number} id The document.
 * @returns {PlacedField[]} The fields.
 */
export function missingFields(id) {
  const values = useEditsStore.getState()[id]?.now.fields ?? NOTHING;
  return placedFields(id).filter(({ field }) => statusOf(field, values) === 'missing');
}

/**
 * Saves the filled form as a new file. When required fields are empty it shows them first.
 *
 * @param {number} id The document.
 */
export function saveFilled(id) {
  if (missingFields(id).length > 0) {
    useFormStore.setState({ checkedId: id, isListOpen: true });
  } else {
    void saveCopy(id);
  }
}
