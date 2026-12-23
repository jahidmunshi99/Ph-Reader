/**
 * @file Tests of the pages that belong to headings.
 */
import { describe, expect, test } from 'vitest';
import { flatten, sectionAt, toSections } from './outline.js';

/** @typedef {import('./outline.js').Heading} Heading */

/**
 * @param {string} title Its words.
 * @param {number | null} page Its page.
 * @param {Heading[]} [children] Headings inside.
 * @returns {Heading} A heading.
 */
const heading = (title, page, children = []) => ({ title, page, destination: null, children });

const pagesOf = (/** @type {Heading[]} */ headings, count = 14) =>
  flatten(toSections(headings, count)).map(({ title, from, to, ownTo }) => [
    title,
    from,
    to,
    ownTo,
  ]);

describe('toSections', () => {
  test('a section ends before the next one of its level', () => {
    const headings = [
      heading('Foreword', 1),
      heading('About', 2),
      heading('Findings', 3, [heading('Indicators', 5), heading('Zones', 7)]),
      heading('Works', 9),
    ];
    expect(pagesOf(headings)).toEqual([
      ['Foreword', 1, 1, 1],
      ['About', 2, 2, 2],
      ['Findings', 3, 8, 4],
      ['Indicators', 5, 6, 6],
      ['Zones', 7, 8, 8],
      ['Works', 9, 14, 14],
    ]);
  });

  test('pages before the first heading get a section of their own', () => {
    const [beginning, first] = toSections([heading('One', 4)], 9);
    expect(beginning).toMatchObject({ isBeginning: true, from: 1, to: 3 });
    expect(first).toMatchObject({ id: '0', from: 4, to: 9 });
  });

  test('headings on one page, in the wrong order or without a page still work', () => {
    const headings = [
      heading('A', 1, [heading('A1', 1)]),
      heading('B', 1),
      heading('Nowhere', null),
      heading('C', 6),
      heading('Earlier', 2),
      heading('Group', null, [heading('Inside', 8)]),
    ];
    expect(pagesOf(headings)).toEqual([
      ['A', 1, 1, null],
      ['A1', 1, 1, 1],
      ['B', 1, 5, 5],
      ['Nowhere', null, null, null],
      ['C', 6, 6, 6],
      ['Earlier', 2, 7, 7],
      ['Group', 8, 14, null],
      ['Inside', 8, 14, 14],
    ]);
  });

  test('no headings give no sections', () => {
    expect(toSections([], 5)).toEqual([]);
  });
});

test('sectionAt finds the innermost section of a page', () => {
  const all = flatten(
    toSections(
      [heading('One', 2, [heading('One.1', 2), heading('One.2', 4)]), heading('Two', 6)],
      9,
    ),
  );
  const titles = [1, 2, 3, 4, 5, 6, 9].map((page) => sectionAt(all, page)?.title);
  expect(titles).toEqual(['', 'One.1', 'One.1', 'One.2', 'One.2', 'Two', 'Two']);
  expect(sectionAt([], 1)).toBeNull();
});
