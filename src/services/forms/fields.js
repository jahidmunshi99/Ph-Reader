/**
 * @file What the fields of a form hold, and where every word in them goes. The helper program draws the
 * words exactly there.
 */
import { BASELINE, breakLines, foreignSign, LINE_HEIGHT, measure } from '../marks/text.js';

/**
 * @typedef {import('../pdf/forms.js').Field} Field
 * @typedef {import('../pdf/forms.js').Widget} Widget
 * @typedef {readonly string[]} FieldValue As `value` in {@link Field}.
 * @typedef {ReadonlyMap<string, FieldValue>} FieldValues What was filled in, by the keys of the fields.
 */

/** Free space between the frame and the words. */
export const FIELD_PADDING = 2;
/** The largest letters in a field with more than one line that says no size, and the smallest ones. */
const [LARGEST, SMALLEST] = [12, 4];
/** Height of capital letters and a part of what hangs below the line, to put words in the middle. */
const MIDDLE = 0.62;

/**
 * Gives what a field holds now.
 *
 * @param {Field} field The field.
 * @param {FieldValues} values What was filled in.
 * @returns {FieldValue} The value.
 */
export function valueOf(field, values) {
  return values.get(field.key) ?? field.value;
}

/**
 * Tells if two values are the same.
 *
 * @param {FieldValue} a One.
 * @param {FieldValue} b The other.
 * @returns {boolean} True when nothing is different.
 */
export function isSame(a, b) {
  return a.length === b.length && a.every((item, index) => item === b[index]);
}

/**
 * Tells how far a field is.
 *
 * @param {Field} field The field.
 * @param {FieldValues} values What was filled in.
 * @returns {'filled' | 'missing' | 'optional'} `missing` when its author wants something in it.
 */
export function statusOf(field, values) {
  if (valueOf(field, values).length > 0) return 'filled';
  return field.isRequired ? 'missing' : 'optional';
}

/**
 * Tells if a choice can be written. The fonts for fields have only the Western alphabet.
 *
 * @param {Field} field A list.
 * @param {Field['options'][number]} option The choice.
 * @returns {boolean} False when its words, or for an open list those of any choice, have other signs.
 */
export function canChoose(field, option) {
  const drawn = field.type === 'list' ? field.options : [option];
  return drawn.every(({ label }) => !foreignSign(label));
}

/**
 * Lists the fields that must change so that the form is as its author made it.
 *
 * @param {readonly Field[]} fields The fields.
 * @param {FieldValues} values What was filled in.
 * @returns {{ key: string, value: FieldValue }[]} The changes.
 */
export function clearing(fields, values) {
  return fields.flatMap((field) => {
    if (field.type === 'signature') return [];
    const { key, initial, type, options } = field;
    const words = type === 'list' ? options.map(({ label }) => label) : labelsOf(field, initial);
    const value = words.some(foreignSign) ? [] : initial;
    return isSame(valueOf(field, values), value) || (type === 'list' && words.some(foreignSign))
      ? []
      : [{ key, value }];
  });
}

/**
 * Gives a value in words.
 *
 * @param {Field} field The field.
 * @param {FieldValue} value What it holds.
 * @returns {string[]} The words of each choice, or what was typed.
 */
export function labelsOf({ options }, value) {
  return value.map((item) => options.find((option) => option.value === item)?.label ?? item);
}

/**
 * Finds the size of the letters. A field without one gets letters that fit.
 *
 * @param {Field} field The field.
 * @param {Widget} widget The place.
 * @param {string} text The words.
 * @returns {number} The size in points.
 */
export function fontSizeOf(field, widget, text) {
  if (field.fontSize > 0) return field.fontSize;
  const { width, height } = spaceOf(widget);
  if (field.type === 'list') return LARGEST;
  if (field.isMultiline) {
    for (let size = LARGEST; size > SMALLEST; size -= 0.5) {
      const lines = breakLines(text, width, (words) => measure(words, size, field));
      if (lines.length * size * LINE_HEIGHT <= height) return size;
    }
    return SMALLEST;
  }
  const byHeight = height / LINE_HEIGHT;
  const wide = field.isComb ? 0 : measure(text, 1, field);
  return Math.max(SMALLEST, Math.min(byHeight, wide > 0 ? width / wide : byHeight));
}

/**
 * Gives the space for words.
 *
 * @param {Widget} widget The place.
 * @returns {{ width: number, height: number, inset: number }} Its size as the person sees it, and how
 *   far it is from the edge of the field.
 */
function spaceOf({ rect: [left, bottom, right, top], turns, edge }) {
  const inset = edge + FIELD_PADDING;
  const [width, height] = turns % 2 ? [top - bottom, right - left] : [right - left, top - bottom];
  return {
    width: Math.max(1, width - 2 * inset),
    height: Math.max(1, height - 2 * edge),
    inset,
  };
}

/**
 * Makes what the native side needs to write a field.
 *
 * @param {Field} field The field.
 * @param {FieldValue} value What it holds now.
 * @returns {import('../native/marks.js').Filled} The value, and how it looks in each place.
 */
export function toFilled(field, value) {
  const places = value.map((item) => field.options.findIndex((option) => option.value === item));
  const options = places.filter((place) => place >= 0);
  const looks = field.widgets.map((widget) => toLook(field, widget, value));
  if (field.type === 'check' || field.type === 'radio') return { value: { type: 'button' }, looks };
  if (field.type === 'list') return { value: { type: 'list', values: value, options }, looks };
  return { value: { type: 'text', text: value[0] ?? '', option: options[0] ?? null }, looks };
}

/**
 * Says where the words go in one place of a field.
 *
 * @param {Field} field The field.
 * @param {Widget} widget The place.
 * @param {FieldValue} value What it holds.
 * @returns {import('../native/marks.js').FieldLook} How it looks.
 */
function toLook(field, widget, value) {
  const { font, isBold, isItalic, color, type } = field;
  const look = { object: widget.id, font, isBold, isItalic, color, fontSize: 0 };
  if (type === 'check' || type === 'radio') {
    return { ...look, isOn: value[0] === widget.value, lines: [], chosen: [] };
  }
  const { width, height, inset } = spaceOf(widget);
  const top = height + widget.edge;
  if (type === 'list') {
    const size = fontSizeOf(field, widget, '');
    const row = size * LINE_HEIGHT;
    const rows = field.options.map((option, index) => ({ option, from: top - index * row }));
    const isIn = ({ from = 0 }) => from > widget.edge;
    const chosen = rows.filter(({ option }) => value.includes(option.value)).filter(isIn);
    return {
      ...look,
      fontSize: size,
      isOn: false,
      lines: rows
        .filter(isIn)
        .map(({ option, from }) => ({ x: inset, y: from - BASELINE * size, text: option.label })),
      chosen: chosen.map(({ from }) => [
        widget.edge,
        from - row,
        width + 2 * inset - widget.edge,
        from,
      ]),
    };
  }
  const [said = ''] = labelsOf(field, value);
  const text = field.isPassword ? '•'.repeat([...said].length) : said;
  const size = fontSizeOf(field, widget, text);
  const middle = widget.edge + (height - MIDDLE * size) / 2;
  /** @type {{ x: number, y: number, text: string }[]} */
  let lines;
  if (field.isComb) {
    const cell = (width + 2 * FIELD_PADDING) / field.maxLength;
    lines = [...text].map((sign, index) => ({
      x: widget.edge + cell * index + (cell - measure(sign, size, field)) / 2,
      y: middle,
      text: sign,
    }));
  } else {
    const words = field.isMultiline
      ? breakLines(text, width, (words) => measure(words, size, field))
      : [text.replaceAll('\n', ' ')];
    const first = top - FIELD_PADDING - BASELINE * size;
    lines = words.map((words, index) => ({
      x: inset + ((width - measure(words, size, field)) * field.align) / 2,
      y: field.isMultiline ? first - index * size * LINE_HEIGHT : middle,
      text: words,
    }));
  }
  return {
    ...look,
    fontSize: size,
    isOn: false,
    lines: lines.filter(({ text }) => text !== ''),
    chosen: [],
  };
}
