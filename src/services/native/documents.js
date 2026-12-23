/**
 * @file Opens, reads and closes files. The interface never sees a path: the person chooses files, and
 * the native side gives each one a number.
 */
import { isTauri } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import * as v from 'valibot';
import { callNative } from './call.js';
import { logProblem } from './log.js';

const count = v.pipe(v.number(), v.integer(), v.minValue(0));

/** In step with `Opened` in `src-tauri/src/documents.rs`. */
const openedSchema = v.object({
  documents: v.array(v.object({ id: count, name: v.string(), size: count })),
  failures: v.array(
    v.object({
      name: v.string(),
      code: v.picklist(['FILE_NOT_FOUND', 'PERMISSION_DENIED', 'FILE_UNREADABLE']),
    }),
  ),
});

/** @typedef {v.InferOutput<typeof openedSchema>} Opened */

/**
 * Shows the file dialog of the system and opens what the person chooses.
 *
 * @returns {Promise<Opened>} The open files; empty when the person cancels.
 * @throws {import('./call.js').NativeError} When the dialog cannot be shown.
 */
export function pickDocuments() {
  return callNative('pick_documents', {}, openedSchema);
}

/**
 * Opens the files that the app was started with, for example by "Open with".
 *
 * @returns {Promise<Opened>} The open files.
 * @throws {import('./call.js').NativeError} When the native side cannot answer.
 */
export function startDocuments() {
  return callNative('start_documents', {}, openedSchema);
}

/**
 * Reads a part of an open file.
 *
 * @param {number} id The document.
 * @param {number} begin First byte.
 * @param {number} end The byte after the last one.
 * @returns {Promise<Uint8Array<ArrayBuffer>>} The bytes.
 * @throws {import('./call.js').NativeError} `FILE_UNREADABLE` when the file changed or is gone.
 */
export async function readDocument(id, begin, end) {
  const range = v.pipe(
    v.instance(ArrayBuffer),
    v.check((bytes) => bytes.byteLength === end - begin, 'wrong length'),
  );
  return new Uint8Array(await callNative('read_document', { id, begin, end }, range));
}

/**
 * Lets go of a file.
 *
 * @param {number} id The document.
 * @returns {Promise<null>} Resolves when it is closed.
 * @throws {import('./call.js').NativeError} When the native side cannot answer.
 */
export function closeDocumentFile(id) {
  return callNative('close_document', { id }, v.null());
}

/**
 * Calls back when files were dropped on the window. The native side has opened them by then.
 *
 * @param {(opened: Opened) => void} onDrop What to do.
 * @returns {() => void} Stops listening.
 */
export function watchDroppedDocuments(onDrop) {
  if (!isTauri()) return () => {};
  const stop = listen('documents-dropped', ({ payload }) => {
    const checked = v.safeParse(openedSchema, payload);
    if (checked.success) onDrop(checked.output);
    else void logProblem('drop', new Error(v.summarize(checked.issues)));
  });
  stop.catch((error) => logProblem('drop', error));
  return () => void stop.then((unlisten) => unlisten()).catch(() => {});
}
