/**
 * @file Works out the marks of a document from those in its file and the changes since then. Undo
 * leaves out the last change and works them out again.
 */

import { isObject } from './geometry.js';

/**
 * @typedef {import('../native/marks.js').Mark} Mark
 * @typedef {import('../native/marks.js').Operation} Operation
 *
 * @typedef {import('../stamps/settings.js').Stamps} Stamps
 *
 * @typedef {object} Marks
 * @property {Mark[]} marks All marks on pages that are there, from the first page.
 * @property {readonly import('../native/marks.js').Placed[] | null} order The pages, or null when they
 *   are those of the file.
 * @property {ReadonlySet<string>} drawn Ids of the marks that the file does not have like this. The
 *   interface draws them until they are saved and opened again.
 * @property {Mark[]} replaced Marks of the file that must not be shown any more.
 * @property {Mark[]} touched Marks of the file of which anything is different.
 * @property {Stamps} stamps The header, page numbers and watermark.
 * @property {ReadonlyMap<string, readonly string[]>} fields What was filled in, by the keys of the
 *   fields.
 */

/**
 * Lists changes one by one, also those that are one step for undo.
 *
 * @param {readonly Operation[]} operations The changes.
 * @returns {Exclude<Operation, { type: 'group' }>[]} All changes in order.
 */
export function flatten(operations) {
  return operations.flatMap((operation) =>
    operation.type === 'group' ? flatten(operation.operations) : [operation],
  );
}

/** Marks of PhReader have ids that begin like this; it can change how they look. */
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
 * Tells if PhReader made a mark or an answer.
 *
 * @param {{ id: string }} item The mark or answer.
 * @returns {boolean} True for its own.
 */
export function isOwn({ id }) {
  return id.startsWith(OWN_ID);
}

/** @type {Stamps} */
const NO_STAMPS = {};

/**
 * Does all changes in order.
 *
 * @param {readonly Mark[]} fileMarks The marks of the file.
 * @param {readonly Operation[]} operations The changes.
 * @param {Stamps} [fileStamps] The header, page numbers and watermark of the file.
 * @returns {Marks} The marks afterwards.
 */
export function replay(fileMarks, operations, fileStamps = NO_STAMPS) {
  const marks = new Map(fileMarks.map((mark) => [mark.id, mark]));
  /** @type {Set<string>} */
  const drawn = new Set();
  /** @type {Marks['order']} */
  let order = null;
  let stamps = fileStamps;
  /** @type {Map<string, readonly string[]>} */
  const fields = new Map();
  for (const operation of flatten(operations)) {
    if (operation.type === 'stamp') {
      stamps = { ...stamps, [operation.kind]: operation.stamp ?? undefined };
      continue;
    }
    if (operation.type === 'field') {
      fields.set(operation.key, operation.value);
      continue;
    }
    if (operation.type === 'pages') {
      ({ order } = operation);
      continue;
    }
    if (operation.type === 'arrange') {
      arrange(marks, operation);
      continue;
    }
    const id = 'mark' in operation ? operation.mark.id : operation.id;
    const before = marks.get(id);
    const after = apply(before, operation);
    if (after) marks.set(id, after);
    else marks.delete(id);
    if (operation.type === 'add' || operation.type === 'change') drawn.add(id);
  }
  const positions = order && new Map(order.map(({ page }, index) => [page, index]));
  const placeOf = (/** @type {Mark} */ { page }) =>
    positions ? (positions.get(page) ?? -1) : page;
  return {
    // Those on removed pages come back with their page. Sorting keeps the order within a page.
    marks: [...marks.values()]
      .filter((mark) => placeOf(mark) >= 0)
      .sort((a, b) => placeOf(a) - placeOf(b)),
    order,
    stamps,
    fields,
    drawn,
    replaced: fileMarks.filter(({ id }) => !marks.has(id) || drawn.has(id)),
    touched: fileMarks.filter((mark) => marks.get(mark.id) !== mark),
  };
}

/**
 * Changes places with the next object above or below on the same page.
 *
 * @param {Map<string, Mark>} marks All marks in order; the order is changed.
 * @param {{ id: string, step: 1 | -1 }} operation Which object, and 1 for up or -1 for down.
 */
function arrange(marks, { id, step }) {
  const mark = marks.get(id);
  const list = [...marks.values()];
  const others = list.filter((item) => isObject(item) && item.page === mark?.page);
  const other = mark && others[others.indexOf(mark) + step];
  if (!other) return;
  const [here, there] = [list.indexOf(mark), list.indexOf(other)];
  [list[here], list[there]] = [other, mark];
  marks.clear();
  for (const item of list) marks.set(item.id, item);
}

/**
 * Does one change to one mark.
 *
 * @param {Mark | undefined} mark The mark before, or undefined when it is new.
 * @param {Exclude<Operation, { type: 'arrange' | 'pages' | 'stamp' | 'field' | 'group' }>} operation The change.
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

/**
 * Tells if a header, page numbers or a watermark is in the file as it must be. Lines with numbers are
 * written again when pages were added, moved or cropped.
 *
 * @param {import('../stamps/settings.js').StampKind} kind Which one.
 * @param {Marks} now The document as it is now.
 * @param {Stamps} fileStamps What the file has.
 * @returns {boolean} True when the file needs no change for it.
 */
export function isInFile(kind, now, fileStamps) {
  const stamp = now.stamps[kind];
  return stamp === fileStamps[kind] && (!stamp || kind === 'watermark' || !now.order);
}
