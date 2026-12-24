/**
 * @file Fields of a form: how far they are, what clearing does, and where the words go.
 */
import { describe, expect, it } from 'vitest';
import { measure } from '../marks/text.js';
import { canChoose, clearing, fontSizeOf, labelsOf, statusOf, toFilled } from './fields.js';

/** @typedef {import('../pdf/forms.js').Field} Field */

/**
 * Makes a field with one place of 200 by 20 points.
 *
 * @param {Partial<Field>} [own] What is different.
 * @param {Partial<Field['widgets'][number]>} [place] What is different about its place.
 * @returns {Field} The field.
 */
function fieldWith(own = {}, place = {}) {
  return {
    key: 'name',
    label: 'Name',
    type: 'text',
    isRequired: false,
    isMultiline: false,
    isPassword: false,
    isComb: false,
    isEditable: false,
    isMulti: false,
    maxLength: 0,
    align: 0,
    options: [],
    format: null,
    hasScript: false,
    value: [],
    initial: [],
    font: 'sans',
    isBold: false,
    isItalic: false,
    fontSize: 10,
    color: '#000000',
    widgets: [
      {
        id: '7R',
        page: 1,
        rect: [100, 500, 300, 520],
        turns: 0,
        edge: 1,
        isDrawn: false,
        value: '',
        ...place,
      },
    ],
    ...own,
  };
}

/**
 * Gives how the only place of a field looks.
 *
 * @param {Field} field The field.
 * @param {string[]} value What it holds.
 * @returns {import('../native/marks.js').FieldLook} How it looks.
 */
function lookOf(field, value) {
  const [look] = toFilled(field, value).looks;
  if (!look) throw new Error('no look');
  return look;
}

const sizes = [
  { value: 'S', label: 'Small' },
  { value: 'L', label: 'Large' },
];

describe('how far a field is', () => {
  it('follows what was filled in, not only what the file holds', () => {
    const field = fieldWith({ isRequired: true, value: ['Rahim'] });
    expect(statusOf(field, new Map())).toBe('filled');
    expect(statusOf(field, new Map([['name', []]]))).toBe('missing');
    expect(statusOf(fieldWith(), new Map())).toBe('optional');
  });
});

describe('clearing a form', () => {
  it('goes back to what the author put in, and leaves other fields alone', () => {
    const fields = [
      fieldWith({ key: 'country', initial: ['Norway'] }),
      fieldWith({ key: 'town', value: ['Oslo'] }),
      fieldWith({ key: 'untouched' }),
      fieldWith({ key: 'signed', type: 'signature', value: ['x'] }),
    ];
    expect(clearing(fields, new Map([['country', ['Chile']]]))).toEqual([
      { key: 'country', value: ['Norway'] },
      { key: 'town', value: [] },
    ]);
  });

  it('empties a field whose first words cannot be written', () => {
    const field = fieldWith({ value: ['Dhaka'], initial: ['ঢাকা'] });
    expect(clearing([field], new Map())).toEqual([{ key: 'name', value: [] }]);
  });
});

describe('choices', () => {
  it('are shown with their words and saved with their values', () => {
    const field = fieldWith({ type: 'combo', options: sizes });
    expect(labelsOf(field, ['L'])).toEqual(['Large']);
    const { value, looks } = toFilled(field, ['L']);
    expect(value).toEqual({ type: 'text', text: 'L', option: 1 });
    expect(looks[0]?.lines.map(({ text }) => text)).toEqual(['Large']);
  });

  it('cannot be made when their letters cannot be written', () => {
    const options = [...sizes, { value: 'B', label: 'বড়' }];
    const [small, , bengali] = options;
    if (!small || !bengali) throw new Error('no choice');
    const combo = fieldWith({ type: 'combo', options });
    expect([canChoose(combo, small), canChoose(combo, bengali)]).toEqual([true, false]);
    // An open list shows all its choices, so all of them have to be written.
    expect(canChoose(fieldWith({ type: 'list', options }), small)).toBe(false);
  });

  it('of an open list are drawn below each other, with a bar behind the chosen ones', () => {
    const field = fieldWith(
      { type: 'list', options: sizes, isMulti: true },
      { rect: [0, 0, 100, 60] },
    );
    const { value } = toFilled(field, ['L']);
    expect(value).toEqual({ type: 'list', values: ['L'], options: [1] });
    const { lines, chosen } = lookOf(field, ['L']);
    expect(lines.map(({ text }) => text)).toEqual(['Small', 'Large']);
    const [bar] = chosen;
    const line = lines[1];
    if (!bar || !line) throw new Error('no bar');
    expect(line.y).toBeGreaterThan(Number(bar[1]));
    expect(line.y).toBeLessThan(Number(bar[3]));
  });
});

describe('a box to tick', () => {
  it('is on only in the place that has the value', () => {
    const [first] = fieldWith({}, { value: 'Domestic' }).widgets;
    const [second] = fieldWith({}, { id: '8R', value: 'Commercial' }).widgets;
    if (!first || !second) throw new Error('no place');
    const field = fieldWith({ type: 'radio', widgets: [first, second] });
    const isOn = (/** @type {string[]} */ value) =>
      toFilled(field, value).looks.map((look) => look.isOn);
    expect(isOn(['Commercial'])).toEqual([false, true]);
    expect(isOn([])).toEqual([false, false]);
  });
});

describe('words in a field', () => {
  it('start left, are in the middle, or end right', () => {
    const wide = measure('Oslo', 10, fieldWith());
    const x = (/** @type {0 | 1 | 2} */ align) =>
      lookOf(fieldWith({ align }), ['Oslo']).lines[0]?.x;
    expect(x(0)).toBeCloseTo(3);
    expect(x(1)).toBeCloseTo((200 - wide) / 2);
    expect(x(2)).toBeCloseTo(197 - wide);
  });

  it('get smaller until they fit when the author says no size', () => {
    const field = fieldWith({ fontSize: 0 });
    const [widget] = field.widgets;
    if (!widget) throw new Error('no place');
    const long = 'A rather long answer that needs more room than there is';
    const size = fontSizeOf(field, widget, long);
    expect(size).toBeLessThan(fontSizeOf(field, widget, 'Short'));
    expect(measure(long, size, field)).toBeLessThanOrEqual(194.01);
  });

  it('are broken into lines that stay inside', () => {
    const field = fieldWith({ isMultiline: true }, { rect: [0, 0, 100, 80] });
    const { lines } = lookOf(field, ['One line\nand another one that is too long']);
    expect(lines.length).toBeGreaterThan(2);
    for (const { text } of lines) expect(measure(text, 10, field)).toBeLessThanOrEqual(94);
    const heights = lines.map(({ y }) => y);
    expect(heights).toEqual([...heights].sort((a, b) => b - a));
  });

  it('have a cell for every letter when the author wants that', () => {
    const { lines } = lookOf(fieldWith({ isComb: true, maxLength: 10 }), ['123']);
    expect(lines.map(({ text }) => text)).toEqual(['1', '2', '3']);
    const [first, second, third] = lines.map(({ x }) => x);
    expect(Number(second) - Number(first)).toBeCloseTo(19.8);
    expect(Number(third) - Number(second)).toBeCloseTo(19.8);
  });

  it('are never drawn when they are a password', () => {
    const field = fieldWith({ isPassword: true });
    expect(toFilled(field, ['hidden']).value).toMatchObject({ text: 'hidden' });
    expect(lookOf(field, ['hidden']).lines.map(({ text }) => text)).toEqual(['••••••']);
  });

  it('use the long side in a field on a turned page', () => {
    const field = fieldWith({ align: 2 }, { rect: [0, 0, 20, 200], turns: 1 });
    expect(lookOf(field, ['Oslo']).lines[0]?.x).toBeGreaterThan(150);
  });
});
