/**
 * @file The list of comments in a text file.
 */
import { expect, it } from 'vitest';
import { writeComments } from './comment-list.js';

const words = {
  page: (/** @type {number} */ page) => `— Page ${page} —`,
  kind: (/** @type {string} */ kind) => kind,
  author: (/** @type {string} */ author) => author || 'Unknown',
  time: (/** @type {string} */ created) => created,
  state: (/** @type {boolean} */ isResolved) => (isResolved ? 'Resolved' : 'Open'),
  reply: 'Reply by',
};

const mark = (/** @type {object} */ change) =>
  /** @type {import('../native/marks.js').Mark} */ (
    /** @type {unknown} */ ({
      kind: 'note',
      page: 1,
      author: 'Mira',
      created: '1 Dec',
      text: '',
      replies: [],
      isResolved: false,
      ...change,
    })
  );

it('writes comments in the order of the pages as they are now', () => {
  const marks = [
    mark({ page: 1, text: 'Second\nline' }),
    mark({
      page: 2,
      kind: 'highlight',
      author: '',
      created: '',
      isResolved: true,
      replies: [{ id: 'r', author: 'Omar', created: '2 Dec', text: 'Done\r\nToday' }],
    }),
    mark({ page: 3, text: 'On a page that was removed' }),
  ];
  const positions = [0, 2, 1, 0];
  expect(writeComments(marks, (page) => positions[page] ?? 0, words)).toBe(
    `— Page 1 —

highlight · Unknown · Resolved
    Reply by Omar · 2 Dec
    Done
    Today

— Page 2 —

note · Mira · 1 Dec · Open
Second
line
`,
  );
});

it('writes nothing without comments', () => {
  expect(writeComments([], () => 1, words)).toBe('');
});
