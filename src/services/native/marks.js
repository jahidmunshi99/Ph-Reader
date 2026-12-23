/**
 * @file Reads the marks and comments of a document, and saves the changes to them and new objects on
 * its pages. The native side always starts from the file as it was opened, so it gets all changes every time.
 */
import * as v from 'valibot';
import { callNative } from './call.js';

/** In step with `Kind` in `src-tauri/src/helper/marks.rs`. */
const KINDS = /** @type {const} */ ([
  'highlight',
  'underline',
  'strikeThrough',
  'note',
  'textBox',
  'drawing',
  'rectangle',
  'ellipse',
  'line',
  'arrow',
  'stamp',
  'image',
  'cover',
  'other',
  'hidden',
]);

const count = v.pipe(v.number(), v.integer(), v.minValue(0));
const numbers = v.array(v.number());
const replySchema = v.object({
  id: v.string(),
  author: v.string(),
  created: v.string(),
  text: v.string(),
});

const colorSchema = v.pipe(v.string(), v.regex(/^#[\da-f]{6}$/));

/** In step with `Mark` in `src-tauri/src/helper/marks.rs`, where every field is explained. */
const markSchema = v.object({
  id: v.string(),
  object: v.nullable(v.string()),
  page: count,
  turns: count,
  kind: v.picklist(KINDS),
  rect: v.tuple([v.number(), v.number(), v.number(), v.number()]),
  quads: v.array(numbers),
  strokes: v.array(numbers),
  line: v.nullable(numbers),
  color: colorSchema,
  width: v.number(),
  fill: v.nullable(colorSchema),
  font: v.picklist(['sans', 'serif', 'mono']),
  isBold: v.boolean(),
  isItalic: v.boolean(),
  image: v.nullable(v.string()),
  fontSize: v.number(),
  lines: v.array(v.string()),
  textWidth: v.number(),
  text: v.string(),
  author: v.string(),
  created: v.string(),
  replies: v.array(replySchema),
  isResolved: v.boolean(),
  isLocked: v.boolean(),
});

const readingSchema = v.object({ marks: v.array(markSchema), isSigned: v.boolean() });
const documentSchema = v.object({ id: count, name: v.string(), size: count });

/**
 * @typedef {v.InferOutput<typeof markSchema> & { box?: [number, number, number, number] }} Mark A
 *   mark, or a new object on a page. Only an object has `box`, the space of its page; it becomes a
 *   part of the page when the document is saved.
 * @typedef {v.InferOutput<typeof replySchema>} Reply
 * @typedef {Mark['kind']} Kind
 * @typedef {v.InferOutput<typeof readingSchema>} Reading
 *
 * @typedef {{ type: 'add', mark: Mark }
 *   | { type: 'change', mark: Mark, at: string }
 *   | { type: 'setText', id: string, text: string, at: string }
 *   | { type: 'remove', id: string }
 *   | { type: 'arrange', id: string, step: 1 | -1 }
 *   | { type: 'addReply', id: string, reply: Reply }
 *   | { type: 'removeReply', id: string, replyId: string }
 *   | { type: 'setResolved', id: string, isResolved: boolean, author: string, at: string,
 *       stateId: string }} Operation One change, in step with `Operation` in
 *   `src-tauri/src/helper/marks.rs`. Only `arrange` is not known there: it puts an object one step
 *   forward or back, and the native side gets the objects in their final order.
 *
 * @typedef {object} Source What the native side needs to make a changed version.
 * @property {number} id The document.
 * @property {string | null} password Its password, when it has one.
 * @property {{ operations: readonly Operation[], objects: readonly Mark[] }} changes All changes of
 *   marks since it was opened, and the objects on its pages, the lowest first.
 */

/**
 * Lists the marks of a document.
 *
 * @param {number} id The document.
 * @param {string | null} password Its password, when it has one.
 * @returns {Promise<Reading>} The marks, and whether the document is signed.
 * @throws {import('./call.js').NativeError} `PDF_NOT_EDITABLE` or `ENGINE_FAILED`.
 */
export function readMarks(id, password) {
  return callNative('read_marks', { id, password }, readingSchema);
}

/**
 * Opens a changed version of a document that is only for looking at. Close it like any file.
 *
 * @param {Source} source The document and its changes.
 * @returns {Promise<v.InferOutput<typeof documentSchema>>} The open file.
 * @throws {import('./call.js').NativeError} As {@link saveDocument}.
 */
export function previewDocument(source) {
  return callNative('preview_document', { ...source }, documentSchema);
}

/**
 * Saves a changed document. The new file is checked before it goes to its place.
 *
 * @param {Source} source The document and its changes.
 * @param {boolean} isCopy Asks where to save. Otherwise the file of the document is replaced.
 * @returns {Promise<v.InferOutput<typeof documentSchema> | null>} The document, which has the name
 *   of the new file now, or null when the person cancels.
 * @throws {import('./call.js').NativeError} `PDF_NOT_EDITABLE`, `ENGINE_FAILED`,
 *   `OUTPUT_NOT_VALID`, `FILE_NOT_SAVED` or `FILE_CHANGED`. The old file is still there then.
 */
export function saveDocument(source, isCopy) {
  return callNative('save_document', { ...source, isCopy }, v.nullable(documentSchema));
}
