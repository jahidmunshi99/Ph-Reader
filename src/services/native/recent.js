/**
 * @file The files that were opened last. They have numbers of their own, not those of open documents.
 */
import * as v from 'valibot';
import { callNative } from './call.js';
import { openedSchema } from './documents.js';

const count = v.pipe(v.number(), v.integer(), v.minValue(0));

/** In step with `Recent` in `src-tauri/src/commands/recent.rs`. */
const recentSchema = v.array(
  v.object({
    id: count,
    documentId: v.nullable(count),
    name: v.string(),
    pageCount: count,
    isProtected: v.boolean(),
    isStarred: v.boolean(),
    isMissing: v.boolean(),
    previews: v.array(v.pipe(v.string(), v.startsWith('data:image/jpeg;base64,'))),
    openedAt: v.pipe(v.string(), v.isoTimestamp()),
  }),
);

/**
 * @typedef {import('./documents.js').Opened} Opened
 * @typedef {v.InferOutput<typeof recentSchema>[number]} RecentFile `documentId` is its number as an
 *   open document, or null while it is closed.
 */

/**
 * Lists the files, the newest first.
 *
 * @returns {Promise<RecentFile[]>} The files.
 * @throws {import('./call.js').NativeError} `STORAGE` when the list cannot be read.
 */
export function listRecent() {
  return callNative('recent_documents', {}, recentSchema);
}

/**
 * Puts an open document on the list. The native side leaves out what the settings do not allow.
 *
 * @param {number} id The open document.
 * @param {{ pageCount: number, isProtected: boolean, previews: string[] }} about What is known.
 * @returns {Promise<null>} Resolves when it is saved.
 * @throws {import('./call.js').NativeError} `STORAGE` when it cannot be written.
 */
export function rememberRecent(id, about) {
  return callNative('remember_document', { id, ...about }, v.null());
}

/**
 * Tells at which page an open document was left the last time.
 *
 * @param {number} id The open document.
 * @returns {Promise<number | null>} The page, from 1, or null when it is not known or not wanted.
 * @throws {import('./call.js').NativeError} `STORAGE` when it cannot be read.
 */
export function lastPageOf(id) {
  return callNative('last_page', { id }, v.nullable(count));
}

/**
 * Writes down at which page an open document is, when it is on the list and the settings allow it.
 *
 * @param {number} id The open document.
 * @param {number} page The page, from 1.
 * @returns {Promise<null>} Resolves when it is saved.
 * @throws {import('./call.js').NativeError} `STORAGE` when it cannot be written.
 */
export function leaveAtPage(id, page) {
  return callNative('leave_page', { id, page }, v.null());
}

/**
 * Opens a file of the list.
 *
 * @param {number} id Its number on the list.
 * @returns {Promise<Opened>} The open file, or why it was not opened.
 * @throws {import('./call.js').NativeError} `STORAGE` when the list cannot be read.
 */
export function openRecentFile(id) {
  return callNative('open_recent', { id }, openedSchema);
}

/**
 * Marks a file of the list with a star, or takes the star away.
 *
 * @param {number} id Its number on the list.
 * @param {boolean} isStarred Whether it has a star from now on.
 * @returns {Promise<null>} Resolves when it is saved.
 * @throws {import('./call.js').NativeError} `STORAGE` when it cannot be written.
 */
export function starRecentFile(id, isStarred) {
  return callNative('star_recent', { id, isStarred }, v.null());
}

/**
 * Shows the file dialog to find a file that was moved, and opens it.
 *
 * @param {number} id Its number on the list.
 * @returns {Promise<Opened>} The open file; empty when the person cancels.
 * @throws {import('./call.js').NativeError} `STORAGE` when the list cannot be written.
 */
export function locateRecentFile(id) {
  return callNative('locate_recent', { id }, openedSchema);
}

/**
 * Removes the list and its previews.
 *
 * @returns {Promise<null>} Resolves when nothing of it is left.
 * @throws {import('./call.js').NativeError} `STORAGE` when it cannot be written.
 */
export function clearRecentFiles() {
  return callNative('clear_recent', {}, v.null());
}
