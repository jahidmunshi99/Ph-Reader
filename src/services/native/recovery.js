/**
 * @file Unsaved work that the native side keeps on this computer, so that it is there after a crash.
 */
import * as v from 'valibot';
import { callNative } from './call.js';

const count = v.pipe(v.number(), v.integer(), v.minValue(0));
const documentSchema = v.object({ id: count, name: v.string(), size: count });

/** In step with `Offer` in `src-tauri/src/recovery.rs`. */
const offerSchema = v.object({
  number: count,
  name: v.string(),
  keptAt: v.pipe(v.string(), v.isoTimestamp()),
  summary: v.string(),
});

/** In step with `Restored` in `src-tauri/src/recovery.rs`. */
const restoredSchema = v.object({
  document: documentSchema,
  sources: v.array(documentSchema),
  pictures: v.array(
    v.object({
      id: v.string(),
      width: count,
      height: count,
      isJpeg: v.boolean(),
      isGray: v.boolean(),
      alpha: count,
    }),
  ),
  edits: v.string(),
  other: v.nullable(count),
});

/**
 * @typedef {v.InferOutput<typeof offerSchema>} Offer Work that can be restored.
 * @typedef {v.InferOutput<typeof restoredSchema>} Restored A document that is open again as it was
 *   opened then, the files of its added pages, its added pictures, its changes as text, and another
 *   open document that has the same file.
 */

/**
 * Writes down the work on a document, in place of what was kept of it before.
 *
 * @param {number} id The document.
 * @param {readonly number[]} files The open files that its added pages come from.
 * @param {string} edits Its changes.
 * @param {string} summary How much was changed.
 * @returns {Promise<null>} Resolves when it is on the disk.
 * @throws {import('./call.js').NativeError} `FILE_NOT_SAVED` when it cannot be written.
 */
export function keepWork(id, files, edits, summary) {
  return callNative('keep_work', { id, files, edits, summary }, v.null());
}

/**
 * Removes the kept work of a document, because it was saved or given up.
 *
 * @param {number} id The document.
 * @returns {Promise<null>} Resolves when nothing of it is left.
 * @throws {import('./call.js').NativeError} `FILE_NOT_SAVED` when it cannot be removed.
 */
export function forgetWork(id) {
  return callNative('forget_work', { id }, v.null());
}

/**
 * Lists the work that can be restored. Only for the start: it closes all documents.
 *
 * @returns {Promise<Offer[]>} The work, the newest first.
 * @throws {import('./call.js').NativeError} When the folder cannot be used.
 */
export function listWork() {
  return callNative('list_work', {}, v.array(offerSchema));
}

/**
 * Opens a document with its kept work, which stays kept.
 *
 * @param {number} number The work.
 * @returns {Promise<Restored>} Everything that is open now.
 * @throws {import('./call.js').NativeError} When its files cannot be read. Nothing is open then.
 */
export function restoreWork(number) {
  return callNative('restore_work', { number }, restoredSchema);
}

/**
 * Removes work that the person does not want.
 *
 * @param {number[]} numbers The work.
 * @returns {Promise<null>} Resolves when nothing of it is left.
 * @throws {import('./call.js').NativeError} `FILE_NOT_SAVED` when some of it cannot be removed.
 */
export function discardWork(numbers) {
  return callNative('discard_work', { numbers }, v.null());
}

/**
 * Reads a picture that was added to an open document.
 *
 * @param {number} document The document.
 * @param {Restored['pictures'][number]} about The picture.
 * @returns {Promise<import('./pictures.js').PictureData>} The picture as `addPicture` got it.
 * @throws {import('./call.js').NativeError} When it cannot be read.
 */
export async function readKeptPicture(document, { id, alpha, ...about }) {
  const answer = await callNative(
    'read_picture',
    { document, picture: id },
    v.instance(ArrayBuffer),
  );
  const bytes = new Uint8Array(answer);
  const end = bytes.length - alpha;
  return { ...about, data: bytes.slice(0, end), alpha: bytes.slice(end) };
}
