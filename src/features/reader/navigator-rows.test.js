/**
 * @file Tests of the rows of the navigator.
 */
import { expect, test } from 'vitest';
import { flatten, toSections } from '../../services/pdf/outline.js';
import { filterRows, listRows, pageOf } from './navigator-rows.js';

const sections = toSections(
  [
    { title: 'Foreword', page: 1, destination: null, children: [] },
    {
      title: 'Findings',
      page: 2,
      destination: null,
      children: [{ title: 'Water zones', page: 4, destination: null, children: [] }],
    },
  ],
  5,
);

const describeRows = (/** @type {import('./navigator-rows.js').Row[]} */ rows) =>
  rows.map(
    ({ section, page, level, position, count }) =>
      `${section?.title ?? 'page'} ${page} L${level} ${position}/${count}`,
  );

test('lists closed headings, and own pages before the headings inside', () => {
  expect(describeRows(listRows(sections, 5, new Set()))).toEqual([
    'Foreword 1 L1 1/2',
    'Findings 2 L1 2/2',
  ]);
  expect(describeRows(listRows(sections, 5, new Set(['1'])))).toEqual([
    'Foreword 1 L1 1/2',
    'Findings 2 L1 2/2',
    'page 2 L2 1/3',
    'page 3 L2 2/3',
    'Water zones 4 L2 3/3',
  ]);
});

test('lists all pages when there are no headings', () => {
  expect(describeRows(listRows([], 2, new Set()))).toEqual(['page 1 L1 1/2', 'page 2 L1 2/2']);
});

test('finds words in any order and one page', () => {
  const all = flatten(sections);
  expect(describeRows(filterRows(all, 5, 'zones WATER'))).toEqual(['Water zones 4 L1 1/1']);
  expect(describeRows(filterRows(all, 5, '3'))).toEqual(['page 3 L1 1/1']);
  expect(filterRows(all, 5, '6')).toEqual([]);
  expect(pageOf('2a', 5)).toBeNull();
});
