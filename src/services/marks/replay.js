/**
 * @file Works out the marks of a document from those in its file and the changes since then. Undo
 * leaves out the last change and works them out again.
 */

/**
 * @typedef {import('../native/marks.js').Mark} Mark
 * @typedef {import('../native/marks.js').Operation} Operation
 *
 * @typedef {object} Marks
 * @property {Mark[]} marks All marks, by page.
 * @property {ReadonlySet<string>} drawn Ids of the marks that the file does not have like this. The
 *   interface draws them until they are saved and opened again.
 * @property {Mark[]} replaced Marks of the file that must not be shown any more.
 * @property {Mark[]} touched Marks of the file of which anything is different.
 */

/** Marks of Ph Reader have ids that begin like this; it can change how they look. */
const OWN_ID = 'phr-';

/**
 * Makes an id for a mark or an answer.
 *
 * @returns {string} The id.
 */
export function newId() {
  return OWN_ID + crypto.randomUUID();
}

/**
 * Tells if Ph Reader made a mark or an answer.
 *
 * @param {{ id: string }} item The mark or answer.
 * @returns {boolean} True for its own.
 */
export function isOwn({ id }) {
  return id.startsWith(OWN_ID);
}

/**
 * Does all changes in order.
 *
 * @param {readonly Mark[]} fileMarks The marks of the file.
 * @param {readonly Operation[]} operations The changes.
 * @returns {Marks} The marks afterwards.
 */
export function replay(fileMarks, operations) {
  const marks = new Map(fileMarks.map((mark) => [mark.id, mark]));
  /** @type {Set<string>} */
  const drawn = new Set();
  for (const operation of operations) {
    const id = 'mark' in operation ? operation.mark.id : operation.id;
    const before = marks.get(id);
    const after = apply(before, operation);
    if (after) marks.set(id, after);
    else marks.delete(id);
    if (operation.type === 'add' || operation.type === 'change') drawn.add(id);
  }
  return {
    // Sorting keeps the order within a page.
    marks: [...marks.values()].sort((a, b) => a.page - b.page),
    drawn,
    replaced: fileMarks.filter(({ id }) => !marks.has(id) || drawn.has(id)),
    touched: fileMarks.filter((mark) => marks.get(mark.id) !== mark),
  };
}

/**
 * Does one change to one mark.
 *
 * @param {Mark | undefined} mark The mark before, or undefined when it is new.
 * @param {Operation} operation The change.
 * @returns {Mark | undefined} The mark afterwards, or undefined when it is gone.
 */
function apply(mark, operation) {
  if (operation.type === 'add') return operation.mark;
  if (!mark) return undefined;
  switch (operation.type) {
    case 'change': {
      const { replies, isResolved } = mark;
      return { ...operation.mark, replies, isResolved };
    }
    case 'setText':
      return { ...mark, text: operation.text };
    case 'addReply':
      return { ...mark, replies: [...mark.replies, operation.reply] };
    case 'removeReply':
      return { ...mark, replies: mark.replies.filter(({ id }) => id !== operation.replyId) };
    case 'setResolved':
      return { ...mark, isResolved: operation.isResolved };
    default:
      return undefined;
  }
}
