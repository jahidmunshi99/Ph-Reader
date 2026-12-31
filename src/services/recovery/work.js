/**
 * @file Writes the changes of a document as text and reads them again after a crash. The text was on a
 * disk where other programs can reach it, so nothing in it is trusted.
 */
import * as v from 'valibot';
import { markSchema, objectEntries, replySchema } from '../native/marks.js';
import { stampSchema } from '../stamps/settings.js';
import { flatten } from '../marks/replay.js';
import { isObject } from '../marks/geometry.js';

/**
 * @typedef {import('../native/marks.js').Operation} Operation
 * @typedef {import('../native/marks.js').Mark} Mark
 * @typedef {import('../../stores/edits-store.js').Edits} Edits
 *
 * @typedef {Pick<Edits, 'operations' | 'cursor' | 'saved' | 'mayReplace' | 'added'>} Work The part of
 *   the changes that cannot be found in the file.
 */

const text = v.string();
const page = v.pipe(v.number(), v.integer(), v.minValue(1));
const rect = v.tuple([v.number(), v.number(), v.number(), v.number()]);
const step = v.picklist([/** @type {const} */ (1), /** @type {const} */ (-1)]);
const mark = v.object({ ...markSchema.entries, ...objectEntries });
const placed = v.object({
  page,
  turns: v.pipe(v.number(), v.integer()),
  crop: v.exactOptional(rect),
});

/** @type {v.GenericSchema<Operation>} */
const operationSchema = v.lazy(() =>
  v.variant('type', [
    v.object({ type: v.literal('add'), mark }),
    v.object({ type: v.literal('change'), mark, at: text }),
    v.object({ type: v.literal('setText'), id: text, text, at: text }),
    v.object({ type: v.literal('remove'), id: text }),
    v.object({ type: v.literal('arrange'), id: text, step }),
    v.object({ type: v.literal('addReply'), id: text, reply: replySchema }),
    v.object({ type: v.literal('removeReply'), id: text, replyId: text }),
    v.object({
      type: v.literal('setResolved'),
      id: text,
      isResolved: v.boolean(),
      author: text,
      at: text,
      stateId: text,
    }),
    v.object({ type: v.literal('pages'), order: v.array(placed), show: v.exactOptional(page) }),
    v.object({
      type: v.literal('stamp'),
      kind: v.picklist(['header', 'numbers', 'watermark']),
      stamp: v.nullable(stampSchema),
    }),
    v.object({ type: v.literal('field'), key: text, value: v.array(text), at: text }),
    v.object({ type: v.literal('group'), operations: v.array(operationSchema) }),
  ]),
);

const addedSchema = v.variant('type', [
  v.object({ type: v.literal('blank'), width: v.number(), height: v.number() }),
  v.object({ type: v.literal('page'), file: v.pipe(v.number(), v.integer(), v.minValue(0)), page }),
  v.object({ type: v.literal('copy'), page, without: v.array(text) }),
]);

const workSchema = v.pipe(
  v.object({
    operations: v.array(operationSchema),
    cursor: v.pipe(v.number(), v.integer(), v.minValue(0)),
    // Where the last change is that is in the file, or whether it was undone and is not in the list.
    saved: v.nullable(v.union([v.pipe(v.number(), v.integer(), v.minValue(0)), v.literal('gone')])),
    mayReplace: v.boolean(),
    added: v.array(addedSchema),
  }),
  v.check(({ operations, cursor }) => cursor <= operations.length, 'wrong cursor'),
);

/**
 * Writes changes as text.
 *
 * @param {Work} work The changes.
 * @returns {string} The text.
 */
export function writeWork({ operations, cursor, saved, mayReplace, added }) {
  const index = saved && operations.indexOf(saved);
  return JSON.stringify({
    operations,
    cursor,
    saved: index === -1 ? 'gone' : index,
    mayReplace,
    added,
  });
}

/**
 * Reads changes from text.
 *
 * @param {string} written What {@link writeWork} gave.
 * @returns {Work} The changes.
 * @throws {Error} When it is not that.
 */
export function readWork(written) {
  const checked = v.safeParse(workSchema, JSON.parse(written));
  if (!checked.success) throw new Error(`Kept work: ${v.summarize(checked.issues)}`);
  const { saved, ...work } = checked.output;
  if (saved === null) return { ...work, saved: null };
  // A change that is not in the list is never the last one of it.
  const gone = /** @type {Operation} */ ({ type: 'group', operations: [] });
  return { ...work, saved: (saved !== 'gone' && work.operations[saved]) || gone };
}

/** What can be counted, in the order in which it is said. */
export const COUNTED = /** @type {const} */ ([
  'comments',
  'textBoxes',
  'objects',
  'pages',
  'fields',
  'stamps',
]);

/** @typedef {Partial<Record<(typeof COUNTED)[number], number>>} Summary */

/**
 * Counts what a person would lose: different comments, text boxes, objects and fields, and how often
 * the pages were changed.
 *
 * @param {Pick<Edits, 'operations' | 'cursor' | 'saved' | 'fileMarks'>} edits The changes.
 * @returns {Summary} How many of each; nothing when changes of the file were only undone.
 */
export function summarize({ operations, cursor, saved, fileMarks }) {
  const used = operations.slice(0, cursor);
  const begin = saved ? used.indexOf(saved) + 1 : 0;
  const marks = new Map(fileMarks.map((item) => [item.id, item]));
  for (const item of flatten(used)) if ('mark' in item) marks.set(item.mark.id, item.mark);
  /** @type {Map<(typeof COUNTED)[number], Set<unknown>>} */
  const found = new Map(COUNTED.map((kind) => [kind, new Set()]));
  for (const item of flatten(used.slice(begin))) {
    if (item.type === 'pages') found.get('pages')?.add(item);
    else if (item.type === 'stamp') found.get('stamps')?.add(item.kind);
    else if (item.type === 'field') found.get('fields')?.add(item.key);
    else {
      const id = 'mark' in item ? item.mark.id : item.id;
      const known = marks.get(id);
      if (!known) continue;
      const kind =
        known.kind === 'textBox' ? 'textBoxes' : isObject(known) ? 'objects' : 'comments';
      found.get(kind)?.add(id);
    }
  }
  // What was added and removed again is not missed by anyone.
  const inFile = new Set(fileMarks.map(({ id }) => id));
  for (const item of flatten(used)) {
    if (item.type !== 'remove' || inFile.has(item.id)) continue;
    for (const ids of found.values()) ids.delete(item.id);
  }
  return Object.fromEntries(
    [...found].flatMap(([kind, items]) => (items.size > 0 ? [[kind, items.size]] : [])),
  );
}

const summarySchema = v.record(v.picklist(COUNTED), v.pipe(v.number(), v.integer()));

/**
 * Reads the counts of {@link summarize} from text.
 *
 * @param {string} written The counts as JSON.
 * @returns {Summary} The counts; nothing when they cannot be read, because the work itself may be fine.
 */
export function readSummary(written) {
  try {
    const checked = v.safeParse(summarySchema, JSON.parse(written));
    return checked.success ? checked.output : {};
  } catch {
    return {};
  }
}
