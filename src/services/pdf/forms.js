/**
 * @file Reads the form of a document with PDF.js, and shows on its pages what was filled in. Scripts
 * of a form are never run.
 */
import { logProblem } from '../native/log.js';
import { baseOf } from './arranged.js';
import { hasXfaForm } from './extras.js';

/**
 * @typedef {import('./engine.js').Pdf} Pdf
 * @typedef {import('../native/marks.js').Mark['rect']} Rect
 *
 * @typedef {'text' | 'combo' | 'list' | 'check' | 'radio' | 'signature'} FieldType
 *
 * @typedef {object} Widget One place of a field on a page.
 * @property {string} id Name of its object, such as `12R`.
 * @property {number} page The page of the file, from 1.
 * @property {Rect} rect Its place, in the units of the page.
 * @property {number} turns Quarter turns against the clock of what is written in it.
 * @property {number} edge Width of its frame.
 * @property {boolean} isDrawn Whether the file itself shows what is in it.
 * @property {string} value For buttons: what the field holds when this one is on.
 *
 * @typedef {object} Field
 * @property {string} key Its full name, which no other field has.
 * @property {string} label What the author calls it.
 * @property {FieldType} type What it is.
 * @property {boolean} isRequired Whether its author wants it to be filled in.
 * @property {boolean} isMultiline Whether its words can have more than one line.
 * @property {boolean} isPassword Whether what is typed must not be seen.
 * @property {boolean} isComb Whether every letter has a cell of its own.
 * @property {boolean} isEditable Whether a drop-down list also takes other words.
 * @property {boolean} isMulti Whether more than one choice of a list is possible.
 * @property {number} maxLength The most letters; 0 for any number.
 * @property {0 | 1 | 2} align Left, middle or right.
 * @property {{ value: string, label: string }[]} options The choices of a list.
 * @property {string | null} format The form of a date, such as `dd/mm/yyyy`.
 * @property {boolean} hasScript Whether its author gave it scripts besides the form of a date. They may
 *   check it or do sums.
 * @property {readonly string[]} value What it holds in the file: the words, the choices, or the value
 *   of the button that is on. Nothing when it is empty.
 * @property {readonly string[]} initial What it holds after clearing the form.
 * @property {Widget[]} widgets Its places, the first one first.
 * @property {'sans' | 'serif' | 'mono'} font Its letters.
 * @property {boolean} isBold Whether they are bold.
 * @property {boolean} isItalic Whether they lean.
 * @property {number} fontSize Their size, or 0 when they fill the field.
 * @property {string} color Their colour.
 *
 * @typedef {Map<string, { page: number, value: string | string[] }>} Undrawn The page and the value of
 *   places, by their names.
 */

/** The bit for a drop-down list that also takes other words. */
const EDITABLE = 1 << 18;

/** What an object is called that can be found in the file. */
const NAME = /^\d+R\d*$/;

/** @type {WeakMap<Pdf, Promise<Field[]>>} */
const known = new WeakMap();

/**
 * Values that a file holds but does not draw, and when all are found.
 *
 * @type {WeakMap<Pdf, { places: Undrawn, ready: Promise<void> }>}
 */
const undrawn = new WeakMap();

/**
 * Lists the fields that a person can fill in, in the order of the pages. They are those of the file as
 * it was opened: pages of other files do not count.
 *
 * @param {Pdf} pdf The document.
 * @returns {Promise<Field[]>} The fields; none for a form that cannot be filled in here.
 */
export function readFields(pdf) {
  const base = baseOf(pdf);
  const fields = known.get(base) ?? read(base);
  known.set(base, fields);
  return fields;
}

/**
 * @param {Pdf} pdf The document as it was opened.
 * @returns {Promise<Field[]>} As {@link readFields}.
 */
async function read(pdf) {
  const objects = await pdf.getFieldObjects();
  if (!objects || (await hasXfaForm(pdf))) return [];
  const pages = pagesOf(pdf, /** @type {{ page?: number }[]} */ ([...objects.values()].flat()));
  /** @type {Map<string, Field>} */
  const fields = new Map();
  for (const index of pages) {
    const page = await pdf.getPage(index + 1);
    for (const data of await page.getAnnotations()) {
      const field = readField(data, index + 1);
      if (!field) continue;
      const same = fields.get(field.key);
      if (same?.type === field.type) same.widgets.push(...field.widgets);
      else if (!same) fields.set(field.key, field);
    }
  }
  return [...fields.values()];
}

/**
 * Describes one place of a field.
 *
 * @param {any} data What PDF.js says about it.
 * @param {number} page Its page, from 1.
 * @returns {Field | null} A field with one place, or null for what cannot be filled in.
 */
function readField(data, page) {
  const type = typeOf(data);
  if (!type || data.hidden || !NAME.test(data.id)) return null;
  // What is locked, or was signed, stays as it is.
  if (data.readOnly || (type === 'signature' && data.fieldValue)) return null;
  const isButton = type === 'check' || type === 'radio';
  const own = isButton ? (type === 'check' ? data.exportValue : data.buttonValue) : '';
  if (typeof own !== 'string') return null;
  /** @type {string[]} */
  const scripts = data.actions ? [...data.actions.values()].flat().map(String) : [];
  const { fontSize = 0, fontName = '', fontColor } = data.defaultAppearanceData ?? {};
  const [left, bottom, right, top] = data.rect;
  return {
    key: data.fieldName || data.id,
    label: labelOf(data),
    type,
    isRequired: Boolean(data.required) && type !== 'signature',
    isMultiline: Boolean(data.multiLine),
    isPassword: Boolean(data.password),
    isComb: Boolean(data.comb),
    isEditable: Boolean(data.combo) && (data.fieldFlags & EDITABLE) !== 0,
    isMulti: Boolean(data.multiSelect),
    maxLength: data.maxLen || 0,
    align: data.textAlignment ?? 0,
    options: (data.options ?? []).map(
      (/** @type {{ exportValue: string | null, displayValue: string | null }} */ option) => ({
        value: option.exportValue ?? option.displayValue ?? '',
        label: option.displayValue ?? option.exportValue ?? '',
      }),
    ),
    format: scripts.map(formatOf).find(Boolean) ?? null,
    hasScript: scripts.some((script) => !formatOf(script)),
    value: toValue(data.fieldValue, isButton),
    initial: toValue(data.defaultFieldValue, isButton),
    widgets: [
      {
        id: data.id,
        page,
        rect: [left, bottom, right, top],
        turns: ((data.rotation ?? 0) / 90) % 4,
        edge: data.borderColor ? (data.borderStyle?.width ?? 1) : 0,
        isDrawn: Boolean(data.hasAppearance),
        value: own,
      },
    ],
    ...lettersOf(String(fontName)),
    fontSize: fontSize > 0 ? fontSize : 0,
    color: fontColor
      ? `#${[...fontColor].map((part) => part.toString(16).padStart(2, '0')).join('')}`
      : '#000000',
  };
}

/**
 * @param {any} data What PDF.js says about a place.
 * @returns {FieldType | null} What it is.
 */
function typeOf(data) {
  if (data.fieldType === 'Tx') return 'text';
  if (data.fieldType === 'Ch') return data.combo ? 'combo' : 'list';
  if (data.fieldType === 'Sig') return 'signature';
  if (data.checkBox) return 'check';
  return data.radioButton ? 'radio' : null;
}

/**
 * Finds words for a field. Many authors give it only a name for programs, such as `form1[0].last_name`.
 *
 * @param {{ alternativeText?: string, fieldName?: string }} data What PDF.js says about it.
 * @returns {string} The words; empty when there are none.
 */
function labelOf({ alternativeText, fieldName = '' }) {
  if (alternativeText?.trim()) return alternativeText.trim();
  const last = fieldName.split('.').at(-1) ?? '';
  return last
    .replace(/\[\d+\]/g, '')
    .replaceAll('_', ' ')
    .trim();
}

/**
 * @param {unknown} value A value of PDF.js.
 * @param {boolean} isButton Whether it belongs to a button.
 * @returns {string[]} It as in {@link Field}.
 */
function toValue(value, isButton) {
  const list = Array.isArray(value) ? value : [value];
  return list.filter(
    (item) => typeof item === 'string' && item !== '' && !(isButton && item === 'Off'),
  );
}

/**
 * Finds the form of a date in the usual script for dates.
 *
 * @param {string} script The script, which is only read.
 * @returns {string | null} For example `dd/mm/yyyy`.
 */
function formatOf(script) {
  return /AFDate_(?:Format|Keystroke)Ex\(\s*["']([^"']{1,40})["']/.exec(script)?.[1] ?? null;
}

/**
 * Finds the fonts that are nearest to the one of the author.
 *
 * @param {string} name What the file calls the font.
 * @returns {Pick<Field, 'font' | 'isBold' | 'isItalic'>} The letters.
 */
function lettersOf(name) {
  // The short names that most programs give to the fonts that every PDF program has.
  const short = /^(He|Ti|Co)(lv|Ro|ur|Bo|Ob|It|BO|BI)$/.exec(name);
  if (short) {
    const [, family, style = ''] = short;
    return {
      font: family === 'Ti' ? 'serif' : family === 'Co' ? 'mono' : 'sans',
      isBold: style.startsWith('B'),
      isItalic: ['Ob', 'It', 'BO', 'BI'].includes(style),
    };
  }
  return {
    font: /times|georgia|garamond|roman|(?<!sans-?)serif/i.test(name)
      ? 'serif'
      : /cour|mono|consol/i.test(name)
        ? 'mono'
        : 'sans',
    isBold: /bold/i.test(name),
    isItalic: /ital|obli/i.test(name),
  };
}

/**
 * Lets PDF.js draw the words and choices that a file holds without a picture of them. It leaves such a
 * field empty otherwise. Many programs that fill in forms write files like that.
 *
 * @param {Pdf} pdf The document.
 * @returns {Promise<Set<number>>} The pages of the file with such fields, from 1.
 */
export async function showUndrawnValues(pdf) {
  const base = baseOf(pdf);
  let entry = undrawn.get(base);
  if (!entry) {
    /** @type {Undrawn} */
    const places = new Map();
    // Pages can be shown and printed without these values.
    const ready = findUndrawn(base, places).catch((error) => logProblem('form values', error));
    entry = { places, ready };
    undrawn.set(base, entry);
  }
  await entry.ready;
  return new Set([...entry.places.values()].map(({ page }) => page));
}

/**
 * Does the work of {@link showUndrawnValues}.
 *
 * @param {Pdf} pdf The document as it was opened.
 * @param {Undrawn} found Gets the places.
 */
async function findUndrawn(pdf, found) {
  const objects = await pdf.getFieldObjects();
  if (!objects || (await hasXfaForm(pdf))) return;
  const filled = /** @type {{ type?: string, value?: unknown, page?: number }[]} */ (
    [...objects.values()].flat()
  ).filter(({ type = '', value }) => value && ['text', 'combobox', 'listbox'].includes(type));
  const storage = pdf.annotationStorage;
  for (const index of pagesOf(pdf, filled)) {
    const page = await pdf.getPage(index + 1);
    for (const data of await page.getAnnotations()) {
      const { id, fieldType, fieldValue, hasAppearance, hidden, password } = data;
      if (hasAppearance || hidden || password || !fieldValue?.length) continue;
      if (fieldType !== 'Tx' && fieldType !== 'Ch') continue;
      const isList = fieldType === 'Ch' && !data.combo;
      const words = [fieldValue].flat();
      const value = isList ? words : words[0];
      found.set(id, { page: index + 1, value });
      // The person may have changed it already.
      if (storage.getRawValue(id) === undefined) storage.setValue(id, { value });
    }
  }
}

/**
 * Finds the pages that have to be looked at for fields.
 *
 * @param {Pdf} pdf The document as it was opened.
 * @param {{ page?: number }[]} objects The fields, as PDF.js lists them.
 * @returns {number[]} The pages, from 0.
 */
function pagesOf(pdf, objects) {
  const places = objects.map(({ page = -1 }) => page);
  // Looking at all pages takes long in a large file, and is needed only when one is not named.
  return places.some((page) => page < 0)
    ? [...Array(pdf.numPages).keys()]
    : [...new Set(places)].sort((a, b) => a - b);
}

/**
 * Lets PDF.js draw what the fields hold now, from the next time on that a page is drawn.
 *
 * @param {Pdf} pdf The document.
 * @param {readonly Field[]} fields Its fields.
 * @param {ReadonlyMap<string, readonly string[]>} values What was filled in, by the keys of the fields.
 */
export function setShownValues(pdf, fields, values) {
  const base = baseOf(pdf);
  const storage = base.annotationStorage;
  const places = undrawn.get(base)?.places;
  for (const { key, type, widgets } of fields) {
    const value = values.get(key);
    for (const { id, value: own } of widgets) {
      const held = places?.get(id);
      if (!value && held) storage.setValue(id, { value: held.value });
      else if (!value) storage.remove(id);
      else if (type === 'list') storage.setValue(id, { value: [...value] });
      else if (type === 'text' || type === 'combo') storage.setValue(id, { value: value[0] ?? '' });
      else storage.setValue(id, { value: value[0] === own });
    }
  }
}
