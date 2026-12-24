/**
 * @file Working out marks: undoing changes, places on turned pages, and words that fit in a box.
 */
import { describe, expect, it } from 'vitest';
import * as geometry from './geometry.js';
import { newId, isInFile, replay } from './replay.js';
import { firstStamp } from '../stamps/settings.js';
import { breakLines, foreignSign } from './text.js';

/** @typedef {import('../native/marks.js').Mark} Mark */

/**
 * Makes a mark.
 *
 * @param {Partial<Mark>} [change] What is different.
 * @returns {Mark} The mark.
 */
function markWith(change = {}) {
  return {
    id: newId(),
    object: null,
    page: 1,
    turns: 0,
    kind: 'rectangle',
    rect: [100, 100, 200, 150],
    quads: [],
    strokes: [],
    line: null,
    color: '#d92d20',
    width: 2,
    fill: null,
    font: 'sans',
    isBold: false,
    isItalic: false,
    image: null,
    fontSize: 12,
    lines: [],
    textWidth: 0,
    text: '',
    author: 'Ana',
    created: '',
    replies: [],
    isResolved: false,
    isLocked: false,
    ...change,
  };
}

const at = '2026-12-23T10:00:00.000Z';
// Every sign is as wide as half the size of the letters.
const measure = (/** @type {string} */ words, /** @type {number} */ size) =>
  (words.length * size) / 2;

describe('replay', () => {
  it('gives the marks of the file when nothing was changed', () => {
    const mark = markWith();
    const { marks, drawn, replaced, touched } = replay([mark], []);
    expect(marks).toEqual([mark]);
    expect([drawn.size, replaced, touched]).toEqual([0, [], []]);
  });

  it('keeps answers when a mark changes its look, and hides the one in the file', () => {
    const mark = markWith({ page: 2 });
    const reply = { id: newId(), author: 'Ben', created: at, text: 'Yes' };
    const added = markWith({ page: 1 });
    const { marks, drawn, replaced } = replay(
      [mark],
      [
        { type: 'addReply', id: mark.id, reply },
        { type: 'change', mark: { ...mark, color: '#1557b0' }, at },
        { type: 'add', mark: added },
      ],
    );
    expect(marks).toEqual([added, { ...mark, color: '#1557b0', replies: [reply] }]);
    expect([...drawn]).toEqual([mark.id, added.id]);
    expect(replaced).toEqual([mark]);
  });

  it('leaves the picture in the file alone when only the comment changes', () => {
    const mark = markWith();
    const { replaced, touched } = replay([mark], [{ type: 'setText', id: mark.id, text: 'A', at }]);
    expect(replaced).toEqual([]);
    expect(touched).toEqual([mark]);
  });

  it('ignores changes of a mark that is gone', () => {
    const mark = markWith();
    const operations = /** @type {import('../native/marks.js').Operation[]} */ ([
      { type: 'remove', id: mark.id },
      { type: 'setText', id: mark.id, text: 'Late', at },
    ]);
    expect(replay([mark], operations)).toMatchObject({ marks: [], replaced: [mark] });
  });
});

describe('places', () => {
  it('finds the same space again on every turned page', () => {
    for (const turns of [0, 1, 2, 3]) {
      const rect = geometry.uprightRect([300, 300], 80, 20, turns);
      expect(geometry.topLeft(rect, turns)).toEqual([300, 300]);
      expect(geometry.sizeOf(rect, turns)).toEqual({ width: 80, height: 20 });
    }
  });

  it('keeps a mark on its page', () => {
    const line = [100, 100, 200, 150];
    const moved = geometry.moveMark(
      markWith({ kind: 'line', line }),
      [900, -900],
      [0, 0, 595, 842],
    );
    expect(moved.rect).toEqual([495, 0, 595, 50]);
    expect(moved.line).toEqual([495, 0, 595, 50]);
  });

  it('never makes a mark so small that it is lost, and keeps the shape of a stamp', () => {
    expect(geometry.resizeMark(markWith(), [1, -1], [-500, 500]).rect).toEqual([
      100, 142, 108, 150,
    ]);
    const stamp = geometry.resizeMark(markWith({ kind: 'stamp' }), [1, 1], [100, 0]);
    expect(stamp.rect).toEqual([100, 100, 300, 200]);
    expect(stamp.fontSize).toBe(50);
  });

  it('moves one end of a line and leaves the other', () => {
    const arrow = markWith({ kind: 'arrow', line: [100, 100, 200, 150] });
    expect(geometry.resizeMark(arrow, [1, 0], [10, 20]).line).toEqual([100, 100, 210, 170]);
    expect(geometry.resizeMark(arrow, [-1, 0], [10, 20]).line).toEqual([110, 120, 200, 150]);
  });

  it('leaves out points that a drawing does not need', () => {
    expect(geometry.simplify([0, 0, 5, 0.1, 10, 0, 10, 10])).toEqual([0, 0, 10, 0, 10, 10]);
  });
});

describe('words', () => {
  it('breaks lines at spaces, at line ends and inside words that are too long', () => {
    const lines = (/** @type {string} */ text) =>
      breakLines(text, 50, (words) => measure(words, 10));
    expect(lines('one two three')).toEqual(['one two', 'three']);
    expect(lines('a\n\nb')).toEqual(['a', '', 'b']);
    expect(lines('abcdefghijklmno')).toEqual(['abcdefghij', 'klmno']);
    expect(lines('')).toEqual(['']);
  });

  it('finds signs that PhReader cannot write on a page', () => {
    expect(foreignSign('Café – 5 € “ok”\n')).toBeNull();
    expect(foreignSign('ঠিক আছে')).toBe('ঠ');
    expect(foreignSign('ok 👍')).toBe('👍');
  });
});

describe('headers and page numbers', () => {
  const stamp = /** @type {const} */ ({ kind: 'numbers' });
  const known = /** @type {import('../stamps/settings.js').Numbers} */ (
    firstStamp('numbers', { date: '', file: '' })
  );
  const fileStamps = { [stamp.kind]: known };
  const pages = /** @type {const} */ ({ type: 'pages', order: [{ page: 1, turns: 0 }] });

  it('are written again when pages change, but stay in the file otherwise', () => {
    expect(isInFile('numbers', replay([], [], fileStamps), fileStamps)).toBe(true);
    expect(isInFile('numbers', replay([], [pages], fileStamps), fileStamps)).toBe(false);
    expect(isInFile('header', replay([], [pages], fileStamps), fileStamps)).toBe(true);
    const removed = replay([], [{ type: 'stamp', ...stamp, stamp: null }], fileStamps);
    expect(removed.stamps.numbers).toBeUndefined();
    expect(isInFile('numbers', removed, fileStamps)).toBe(false);
  });

  it('are changed in one step with other things', () => {
    const { stamps, order } = replay([], [
      { type: 'group', operations: [pages, { type: 'stamp', ...stamp, stamp: known }] },
    ]); // prettier-ignore
    expect([stamps.numbers, order]).toEqual([known, pages.order]);
  });
});

describe('fields of a form', () => {
  const fill = (/** @type {string} */ key, /** @type {string[]} */ value) =>
    ({ type: /** @type {const} */ ('field'), key, value, at: '2026-12-24T12:00:00Z' }); // prettier-ignore

  it('hold what was filled in last, and nothing when all is undone', () => {
    const steps = [fill('name', ['Nus']), fill('name', ['Nusrat']), fill('town', [])];
    expect([...replay([], steps).fields]).toEqual([
      ['name', ['Nusrat']],
      ['town', []],
    ]);
    expect(replay([], []).fields.size).toBe(0);
  });
});

describe('objects', () => {
  /** @type {Mark['rect']} */
  const box = [0, 0, 600, 800];

  it('change places with the next one on the same page only', () => {
    const [a, other, mark, b] = [
      markWith({ box }),
      markWith({ box, page: 2 }),
      markWith(),
      markWith({ box }),
    ];
    const adds = [a, other, mark, b].map((item) => ({
      type: /** @type {const} */ ('add'),
      mark: item,
    }));
    const order = (/** @type {import('../native/marks.js').Operation[]} */ ...more) =>
      replay([], [...adds, ...more])
        .marks.filter((item) => item.box && item.page === 1)
        .map(({ id }) => id);
    expect(order()).toEqual([a.id, b.id]);
    expect(order({ type: 'arrange', id: a.id, step: 1 })).toEqual([b.id, a.id]);
    expect(order({ type: 'arrange', id: b.id, step: 1 })).toEqual([a.id, b.id]);
    expect(order({ type: 'arrange', id: 'gone', step: -1 })).toEqual([a.id, b.id]);
  });

  it('are where the person types it, however the page is turned', () => {
    for (const turns of [0, 1, 2, 3]) {
      const object = markWith({ box, turns });
      const moved = geometry.placeAt(object, { x: 50, y: 70 });
      expect(geometry.placeOf(moved), String(turns)).toMatchObject({ x: 50, y: 70 });
      const sized = geometry.placeAt(moved, { width: 33 });
      expect(geometry.placeOf(sized)).toMatchObject({ x: 50, y: 70, width: 33 });
      const outside = geometry.placeOf(geometry.placeAt(object, { x: 5000 }));
      expect(outside.x + outside.width).toBe(turns % 2 === 0 ? 600 : 800);
    }
    const image = geometry.placeAt(markWith({ box, kind: 'image' }), { height: 100 });
    expect(geometry.placeOf(image)).toMatchObject({ width: 200, height: 100 });
  });
});
