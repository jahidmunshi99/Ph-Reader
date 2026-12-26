/**
 * @file Export and conversion: pictures of pages, new documents from pictures, words and office files,
 * and smaller copies. No command gets or gives a path.
 */
import * as v from 'valibot';
import { callNative } from './call.js';
import { openedSchema } from './documents.js';

const count = v.pipe(v.number(), v.integer(), v.minValue(0));
export const savedSchema = v.object({ name: v.string(), file: count });
/** A new document that is open now, with its number for {@link showFile}. */
export const writtenSchema = v.object({ ...openedSchema.entries, file: v.nullable(count) });
const shrunkSchema = v.object({ opened: openedSchema, before: count, after: count });

/**
 * @typedef {import('./documents.js').Opened} Opened
 * @typedef {v.InferOutput<typeof savedSchema>} Saved A new file: its name, and its number for
 *   {@link showFile}.
 * @typedef {v.InferOutput<typeof writtenSchema>} Written A new document; no file when the person
 *   cancels.
 * @typedef {v.InferOutput<typeof shrunkSchema>} Shrunk The smaller copy, and how many bytes the
 *   document and the copy have. There is no file when the person cancels or it is not smaller.
 * @typedef {'pictures' | 'text' | 'office'} Material What a new document can be made from.
 *
 * @typedef {{ width: number, height: number }} NewPage A page of a new document, in points.
 *
 * @typedef {object} NewObject What is on a page: a part of `Mark`, which has defaults for the rest.
 * @property {number} page The page, from 1.
 * @property {'image' | 'textBox'} kind What it is.
 * @property {import('./marks.js').Mark['rect']} rect Its space.
 * @property {string} [image] Name of its picture.
 * @property {import('./marks.js').Mark['font']} [font] Its font.
 * @property {number} [fontSize] Size of the words.
 * @property {string[]} [lines] The words.
 */

/**
 * Writes a picture into the folder of `partsFolder`. No file is replaced.
 *
 * @param {number} document The document it comes from.
 * @param {string} name Its name, without an ending.
 * @param {Uint8Array} content A PNG or JPEG file.
 * @returns {Promise<Saved>} The new file. Its name is another one when this is taken or not allowed.
 * @throws {import('./call.js').NativeError} `FILE_NOT_SAVED` when it cannot be written.
 */
export function savePicture(document, name, content) {
  // A header holds only ASCII, and JSON can write every other sign with its number.
  const about = JSON.stringify({ document, name: name.toWellFormed() }).replaceAll(
    /[\u007f-\uffff]/g,
    (sign) => `\\u${sign.charCodeAt(0).toString(16).padStart(4, '0')}`,
  );
  return callNative('save_picture', content, savedSchema, { about });
}

/**
 * Opens a document that was made since the app was started, also when it was closed since.
 *
 * @param {number} file Its number.
 * @returns {Promise<Opened>} The document, or why it cannot be opened.
 * @throws {import('./call.js').NativeError} When the native side cannot answer.
 */
export function openFile(file) {
  return callNative('open_file', { file }, openedSchema);
}

/**
 * Shows a file that was made since the app was started in the file manager of the system.
 *
 * @param {number} file Its number.
 * @returns {Promise<null>} Resolves when it is shown.
 * @throws {import('./call.js').NativeError} `FILE_NOT_FOUND` when it is not there any more.
 */
export function showFile(file) {
  return callNative('show_file', { file }, v.null());
}

/**
 * Shows the file dialog for what a new document is made from. Close each file like a document.
 *
 * @param {Material} material Which kind of files.
 * @returns {Promise<Opened>} The files; empty when the person cancels.
 * @throws {import('./call.js').NativeError} When the dialog cannot be shown.
 */
export function pickMaterial(material) {
  return callNative('pick_material', { material }, openedSchema);
}

/**
 * Asks where to save, writes a new document there and opens it.
 *
 * @param {number} id A file it is made from; its folder is shown first.
 * @param {NewPage[]} pages The pages.
 * @param {NewObject[]} objects What is on them.
 * @param {string} name Suggested name.
 * @returns {Promise<Opened>} The new file; empty when the person cancels.
 * @throws {import('./call.js').NativeError} `ENGINE_FAILED`, `OUTPUT_NOT_VALID` or
 *   `FILE_NOT_SAVED`. There is no new file then.
 */
export function createDocument(id, pages, objects, name) {
  const all = objects.map((object, index) => ({
    id: `phr-${index}`,
    color: '#000000',
    text: '',
    author: '',
    created: '',
    replies: [],
    ...object,
  }));
  return callNative('create_document', { id, pages, objects: all, name }, openedSchema);
}

/**
 * Makes a copy of a document that takes less space. When it is smaller, it asks where to save it and
 * opens it.
 *
 * @param {import('./marks.js').Source} source The document with its changes.
 * @param {string} name Suggested name.
 * @returns {Promise<Shrunk>} What came of it.
 * @throws {import('./call.js').NativeError} As {@link createDocument}, and `PDF_NOT_EDITABLE`.
 */
export function shrinkDocument(source, name) {
  return callNative('shrink_document', { source, name }, shrunkSchema);
}

/**
 * Tells if LibreOffice is on this computer.
 *
 * @param {boolean} isChoosing Lets the person say first where it is.
 * @returns {Promise<boolean>} True when it can be used.
 * @throws {import('./call.js').NativeError} `STORAGE` when the choice cannot be remembered.
 */
export function findOffice(isChoosing) {
  return callNative('find_office', { isChoosing }, v.boolean());
}

/**
 * Asks where to save, converts an office file with LibreOffice and opens the new document.
 *
 * @param {number} id The file.
 * @param {string} name Suggested name.
 * @returns {Promise<Written>} The new file; empty when the person cancels or {@link stopOffice} was
 *   called.
 * @throws {import('./call.js').NativeError} `OFFICE_NOT_FOUND`, `OFFICE_FAILED`,
 *   `OUTPUT_NOT_VALID` or `FILE_NOT_SAVED`. There is no new file then.
 */
export function convertOffice(id, name) {
  return callNative('convert_office', { id, name }, writtenSchema);
}

/**
 * Stops {@link convertOffice}.
 *
 * @returns {Promise<null>} Resolves when that was said, not when it is over.
 * @throws {import('./call.js').NativeError} When the native side cannot answer.
 */
export function stopOffice() {
  return callNative('stop_office', {}, v.null());
}
