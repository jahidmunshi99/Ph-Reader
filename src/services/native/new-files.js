/**
 * @file Makes new files from pages of open documents: combining, extracting and splitting. The
 * documents stay as they are.
 */
import * as v from 'valibot';
import { callNative } from './call.js';
import { openedSchema } from './documents.js';

/**
 * @typedef {import('./documents.js').Opened} Opened
 * @typedef {import('./marks.js').Source} Source
 *
 * @typedef {object} SourcePages
 * @property {Source} source The document with its changes.
 * @property {number[]} pages Its pages as they are now, from 1.
 * @property {string | null} title Words of a bookmark that leads to them.
 */

/**
 * Shows the file dialog and opens what the person chooses only to take pages from it.
 *
 * @param {boolean} isSeveral Whether more than one can be chosen.
 * @returns {Promise<Opened>} The open files; empty when the person cancels.
 * @throws {import('./call.js').NativeError} When the dialog cannot be shown.
 */
export function pickSources(isSeveral) {
  return callNative('pick_sources', { isSeveral }, openedSchema);
}

/**
 * Asks where to save, writes a new file there and opens it.
 *
 * @param {SourcePages[]} sources The pages in their order.
 * @param {boolean} keepsBookmarks Whether the bookmarks of the documents come along.
 * @param {string} name Suggested name.
 * @returns {Promise<Opened>} The new file; empty when the person cancels.
 * @throws {import('./call.js').NativeError} `PDF_NOT_EDITABLE`, `ENGINE_FAILED`,
 *   `OUTPUT_NOT_VALID` or `FILE_NOT_SAVED`. There is no new file then.
 */
export function collectPages(sources, keepsBookmarks, name) {
  return callNative('collect_pages', { sources, keepsBookmarks, name }, openedSchema);
}

/**
 * Finds how many pages each part of a document can have, so that no part is larger than a limit. A
 * page that is larger alone gets a part of its own.
 *
 * @param {Source} source The document with its changes.
 * @param {number} limit Bytes.
 * @returns {Promise<number[]>} The pages of each part, in order.
 * @throws {import('./call.js').NativeError} `PDF_NOT_EDITABLE` or `ENGINE_FAILED`.
 */
export function divideDocument(source, limit) {
  const lengths = v.array(v.pipe(v.number(), v.integer(), v.minValue(1)));
  return callNative('divide_document', { source, limit }, lengths);
}

/**
 * Gives the name of the folder for the parts of a document. The first one is where its file is.
 *
 * @param {number} id The document.
 * @param {boolean} isChoosing Lets the person choose another one first.
 * @returns {Promise<string>} The name, without the folders around it.
 * @throws {import('./call.js').NativeError} When the document is not open.
 */
export function partsFolder(id, isChoosing) {
  return callNative('parts_folder', { id, isChoosing }, v.string());
}

/**
 * Writes parts of a document as new files into the folder of {@link partsFolder}. No file is replaced.
 *
 * @param {Source} source The document with its changes.
 * @param {{ name: string, pages: number[] }[]} parts The files.
 * @returns {Promise<string[]>} Their names, which are others when these are taken or not allowed.
 * @throws {import('./call.js').NativeError} As {@link collectPages}.
 */
export function splitDocument(source, parts) {
  return callNative('split_document', { source, parts }, v.array(v.string()));
}
