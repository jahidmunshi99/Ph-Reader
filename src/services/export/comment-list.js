/**
 * @file Writes the comments of a document as plain text, page by page. Without the window, so that it
 * can be tested alone.
 */

/**
 * @typedef {import('../native/marks.js').Mark} Mark
 *
 * @typedef {object} Words How the app says things.
 * @property {(page: number) => string} page A line before the comments of a page.
 * @property {(kind: Mark['kind']) => string} kind Name of a kind of mark.
 * @property {(author: string) => string} author A name, also for somebody without one.
 * @property {(created: string) => string} time When it was written; can be empty.
 * @property {(isResolved: boolean) => string} state Open or resolved.
 * @property {string} reply Before the name of somebody who answered.
 */

/**
 * Writes the comments.
 *
 * @param {readonly Mark[]} marks The marks with their comments.
 * @param {(page: number) => number} positionOf Finds where a page is now by its lasting number, from 1.
 *   Smaller numbers are pages that were removed.
 * @param {Words} words The words of the app.
 * @returns {string} The text of the file; empty when there is nothing to write.
 */
export function writeComments(marks, positionOf, words) {
  const placed = marks
    .map((mark) => ({ mark, position: positionOf(mark.page) }))
    .filter(({ position }) => position > 0)
    .sort((a, b) => a.position - b.position);
  const pages = Map.groupBy(placed, ({ position }) => position);
  const parts = [...pages].map(([page, found]) =>
    [words.page(page), ...found.map(({ mark }) => writeOne(mark, words))].join('\n\n'),
  );
  return parts.length > 0 ? `${parts.join('\n\n')}\n` : '';
}

/**
 * Writes a comment with its answers.
 *
 * @param {Mark} mark The mark.
 * @param {Words} words The words of the app.
 * @returns {string} Some lines; the answers are indented.
 */
function writeOne({ kind, author, created, text, replies, isResolved }, words) {
  const head = [
    words.kind(kind),
    words.author(author),
    words.time(created),
    words.state(isResolved),
  ];
  const answers = replies.flatMap((reply) => [
    `    ${join([`${words.reply} ${words.author(reply.author)}`, words.time(reply.created)])}`,
    ...indent(reply.text),
  ]);
  return [join(head), ...(text === '' ? [] : text.split(/\r\n?|\n/)), ...answers].join('\n');
}

const join = (/** @type {string[]} */ parts) => parts.filter((part) => part !== '').join(' · ');

const indent = (/** @type {string} */ text) => text.split(/\r\n?|\n/).map((line) => `    ${line}`);
