/**
 * @file Reads the marks and comments of a document, and saves the changes to them, new objects on its
 * pages, what is added to all pages, and another order of the pages. The native side always starts from
 * the file as it was opened, so it gets all changes every time.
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
const rectSchema = v.tuple([v.number(), v.number(), v.number(), v.number()]);
export const replySchema = v.object({
  id: v.string(),
  author: v.string(),
  created: v.string(),
  text: v.string(),
});

const colorSchema = v.pipe(v.string(), v.regex(/^#[\da-f]{6}$/));

/** In step with `Mark` in `src-tauri/src/helper/marks.rs`, where every field is explained. */
export const markSchema = v.object({
  id: v.string(),
  object: v.nullable(v.string()),
  page: count,
  turns: count,
  kind: v.picklist(KINDS),
  rect: rectSchema,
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

/**
 * The parts of a mark that only an object has: new content of a page, which does not come from a file.
 * In step with `Replaced` and `OwnWords` in `src-tauri/src/helper/marks.rs`; the rest is for showing it.
 */
export const objectEntries = {
  box: v.exactOptional(rectSchema),
  replaces: v.exactOptional(
    v.object({ area: rectSchema, space: rectSchema, paper: colorSchema, hasFont: v.boolean() }),
  ),
  own: v.exactOptional(
    v.object({ lines: v.array(v.array(v.pipe(v.number(), v.integer()))), width: v.number() }),
  ),
};

const readingSchema = v.object({
  marks: v.array(markSchema),
  isSigned: v.boolean(),
  // What PhReader added to all pages and can change, with the layer that hides it.
  stamps: v.array(
    v.object({
      kind: v.picklist(['header', 'numbers', 'watermark']),
      settings: v.string(),
      layer: v.nullable(v.string()),
    }),
  ),
  // Words for fields of forms that their places on the pages do not have.
  labels: v.array(v.object({ object: v.string(), text: v.string() })),
  // The whole space of pages of which only a part is shown.
  wider: v.array(v.object({ page: count, rect: rectSchema })),
});
const documentSchema = v.object({ id: count, name: v.string(), size: count });

/**
 * @typedef {v.InferOutput<typeof markSchema> & v.InferOutput<v.ObjectSchema<typeof objectEntries, undefined>>} Mark A mark, or a new
 *   object on a page. Only an object has `box`, the space of its page; it becomes a part of the page
 *   when the document is saved. `replaces` tells which words of the page a text box stands for: a band
 *   through their letters, their space and the colour behind them, and whether their font can be used.
 *   `own` has the numbers of the letters in that font when it is used, and the width of the longest line
 *   for each unit of the size.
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
 *       stateId: string }
 *   | { type: 'pages', order: readonly Placed[], show?: number }
 *   | { type: 'stamp', kind: Stamp['kind'], stamp: Stamp | null }
 *   | { type: 'field', key: string, value: readonly string[], at: string }
 *   | { type: 'group', operations: readonly Operation[] }} Operation One change, in step with
 *   `Operation` in `src-tauri/src/helper/marks.rs`. Five are not known there, because the native side
 *   gets the objects, pages, stamps and fields as they are at the end: `arrange` puts an object one step
 *   forward or back, `pages` gives all pages that the document has now, with the page to look at,
 *   `stamp` gives the header, page numbers or watermark, or null for none, `field` gives what a field of
 *   a form holds, and `group` holds changes that are one step for undo.
 *
 * @typedef {import('../stamps/settings.js').Stamp} Stamp
 * @typedef {{ page: number, turns: number, crop?: Mark['rect'] }} Placed A page in the order of the
 *   document: its lasting number (its place in the file as it was opened, or a number after the last
 *   page when it was added), quarter turns to the right besides those of its file, and the part of it
 *   that is shown when that is another one than in its file.
 * @typedef {{ type: 'blank', width: number, height: number }
 *   | { type: 'page', file: number, page: number }
 *   | { type: 'copy', page: number, without: string[] }} Added A page that was added: an empty one with
 *   its size in points, one of another file, or a copy of a page of this file without some of its
 *   marks. `file` is its place among the files, `page` begins at 1.
 *
 * @typedef {object} FieldLook One place of a field, in step with `Look` in
 *   `src-tauri/src/helper/forms.rs`.
 * @property {string} object Name of its object in the file as it was opened.
 * @property {boolean} isOn Whether this button is on.
 * @property {{ x: number, y: number, text: string }[]} lines The words, from the lower left corner.
 * @property {number[][]} chosen The chosen rows of a list.
 * @property {number} fontSize Size of the words.
 * @property {Mark['font']} font Their font.
 * @property {boolean} isBold Whether they are bold.
 * @property {boolean} isItalic Whether they lean.
 * @property {string} color Their colour.
 *
 * @typedef {object} Filled A field of a form with what it holds now.
 * @property {{ type: 'text', text: string, option: number | null }
 *   | { type: 'list', values: readonly string[], options: number[] }
 *   | { type: 'button' }} value The value.
 * @property {FieldLook[]} looks All its places.
 *
 * @typedef {object} Source What the native side needs to make a changed version.
 * @property {number} id The document.
 * @property {string | null} password Its password, when it has one.
 * @property {object} changes What is different since it was opened.
 * @property {readonly Operation[]} changes.operations All changes of marks.
 * @property {readonly Mark[]} changes.objects The objects on its pages, the lowest first.
 * @property {readonly { document: number, password: string | null }[]} changes.files Other files that
 *   pages come from.
 * @property {readonly Added[]} changes.added The pages that were added.
 * @property {readonly Placed[] | null} changes.order Its pages, or null when they are as they were.
 * @property {readonly { kind: Stamp['kind'], settings: string | null,
 *   parts: readonly import('../stamps/layout.js').Part[] }[]} changes.stamps The headers, page numbers
 *   and watermarks that are different, with everything that they draw. Without settings they go.
 * @property {readonly Filled[]} changes.fields The fields of forms that hold something else.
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
 * Finds out if words of a page can be replaced by others.
 *
 * @param {{ id: number, password: string | null, changes: Pick<Source['changes'], 'added' | 'files'> &
 *   { operations: [] } }} source The document, with the pages that were added.
 * @param {number} page The lasting number of the page.
 * @param {Mark['rect']} area A band through the letters.
 * @returns {Promise<'seen' | 'unseen' | 'none'>} Whether they are seen, lie unseen over a picture of
 *   them, or cannot be taken out.
 * @throws {import('./call.js').NativeError} `PDF_NOT_EDITABLE` or `ENGINE_FAILED`.
 */
export function findWords(source, page, area) {
  const args = { source, page, area };
  return callNative('find_words', args, v.picklist(['seen', 'unseen', 'none']));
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
 * @param {boolean} isAgain Uses the place where the last saving failed, when it did.
 * @returns {Promise<v.InferOutput<typeof documentSchema> | null>} The document, which has the name
 *   of the new file now, or null when the person cancels.
 * @throws {import('./call.js').NativeError} `PDF_NOT_EDITABLE`, `ENGINE_FAILED`,
 *   `OUTPUT_NOT_VALID`, `FILE_NOT_SAVED`, `DISK_FULL` or `FILE_CHANGED`. The old file is still there then.
 */
export function saveDocument(source, isCopy, isAgain) {
  const args = { ...source, isCopy, isAgain };
  return callNative('save_document', args, v.nullable(documentSchema));
}
