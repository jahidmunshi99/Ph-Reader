/**
 * @file Changes that were written down are the same when they are read again, and are counted the way
 * a person would.
 */
import { expect, it } from 'vitest';
import { firstStamp } from '../stamps/settings.js';
import { readSummary, readWork, summarize, writeWork } from './work.js';

/** @typedef {import('./work.js').Operation} Operation */

/**
 * @param {string} id Its name.
 * @param {Partial<import('./work.js').Mark>} [change] What is different.
 * @returns {import('./work.js').Mark} A mark.
 */
const mark = (id, change) => ({
  id,
  object: null,
  page: 1,
  turns: 0,
  kind: 'note',
  rect: [0, 0, 20, 20],
  quads: [],
  strokes: [],
  line: null,
  color: '#ffcc00',
  width: 1,
  fill: null,
  font: 'sans',
  isBold: false,
  isItalic: false,
  image: null,
  fontSize: 12,
  lines: [],
  textWidth: 0,
  text: 'বাংলা “words”',
  author: '',
  created: '2026-12-25T10:00:00Z',
  replies: [],
  isResolved: false,
  isLocked: false,
  ...change,
});
const at = '2026-12-25T10:00:00Z';
const reply = { id: 'r', author: '', created: at, text: 'yes' };
/** @type {[number, number, number, number]} */
const box = [0, 0, 600, 800];

/** One of every kind. @type {Operation[]} */
const every = [
  { type: 'add', mark: mark('a') },
  { type: 'change', mark: mark('a', { color: '#000000' }), at },
  { type: 'setText', id: 'file', text: 'new', at },
  { type: 'addReply', id: 'a', reply },
  { type: 'removeReply', id: 'a', replyId: 'r' },
  { type: 'setResolved', id: 'a', isResolved: true, author: '', at, stateId: 's' },
  { type: 'add', mark: mark('t', { kind: 'textBox', box }) },
  {
    type: 'add',
    mark: mark('w', {
      kind: 'textBox',
      box,
      replaces: { area: [1, 2, 3, 4], space: [1, 0, 3, 9], paper: '#ffffff', hasFont: true },
      own: { lines: [[3, -250, 1]], width: 1.4 },
    }),
  },
  { type: 'add', mark: mark('i', { kind: 'image', image: 'p', box }) },
  { type: 'arrange', id: 'i', step: -1 },
  { type: 'remove', id: 'other' },
  { type: 'pages', order: [{ page: 2, turns: 1, crop: box }], show: 2 },
  { type: 'stamp', kind: 'watermark', stamp: firstStamp('watermark', { date: '', file: '' }) },
  { type: 'stamp', kind: 'header', stamp: null },
  { type: 'field', key: 'name', value: ['Karim'], at },
  {
    type: 'group',
    operations: [
      { type: 'add', mark: mark('b') },
      { type: 'add', mark: mark('gone') },
      { type: 'remove', id: 'gone' },
    ],
  },
];
/** @type {import('./work.js').Work['added']} */
const added = [
  { type: 'blank', width: 600, height: 800 },
  { type: 'page', file: 0, page: 3 },
  { type: 'copy', page: 1, without: ['a'] },
];

it('gives back everything that was written', () => {
  const work = { operations: every, cursor: 9, saved: every[2] ?? null, mayReplace: true, added };
  const read = readWork(writeWork(work));
  expect(read).toEqual(work);
  expect(read.saved).toBe(read.operations[2]);
  expect(readWork(writeWork({ ...work, saved: null })).saved).toBeNull();
});

it('remembers that the saved change was undone', () => {
  const saved = every[0] ?? null;
  const work = { operations: every.slice(1), cursor: 0, saved, mayReplace: true, added: [] };
  const read = readWork(writeWork(work));
  expect(read.saved).not.toBeNull();
  expect(read.operations).not.toContain(read.saved);
});

it('refuses what it does not understand', () => {
  const work = { operations: every, cursor: 1, saved: null, mayReplace: false, added: [] };
  const change = (/** @type {object} */ part) =>
    JSON.stringify({ ...JSON.parse(writeWork(work)), ...part });
  expect(() => readWork('{')).toThrow();
  expect(() => readWork(change({ cursor: 99 }))).toThrow();
  expect(() => readWork(change({ operations: [{ type: 'later' }] }))).toThrow();
  expect(() => readWork(change({ operations: [{ type: 'add', mark: {} }] }))).toThrow();
});

it('counts what would be lost', () => {
  const fileMarks = [mark('file'), mark('other')];
  const all = { operations: every, cursor: every.length, saved: null, fileMarks };
  expect(summarize(all)).toEqual({
    comments: 4,
    textBoxes: 2,
    objects: 1,
    pages: 1,
    fields: 1,
    stamps: 2,
  });
  expect(summarize({ ...all, cursor: 7, saved: every[5] ?? null })).toEqual({ textBoxes: 1 });
  expect(summarize({ ...all, cursor: 0, saved: every[5] ?? null })).toEqual({});
  expect(readSummary('{"comments":4}')).toEqual({ comments: 4 });
  expect(readSummary('{"comments":"4"}')).toEqual({});
  expect(readSummary('')).toEqual({});
});
