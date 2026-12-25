/**
 * @file Lists the fonts of a document, and writes a new file that says something else about itself. The
 * document itself stays as it is.
 */
import * as v from 'valibot';
import { callNative } from './call.js';
import { openedSchema } from './documents.js';

const fontSchema = v.object({
  name: v.string(),
  kind: v.picklist(['type1', 'trueType', 'type3', 'type1Cid', 'trueTypeCid', 'other']),
  isEmbedded: v.boolean(),
});

/**
 * @typedef {v.InferOutput<typeof fontSchema>} Font A font that the pages can use: its name, which can
 *   be empty, how it is made, and whether the document carries it.
 *
 * @typedef {import('../pdf/packet.js').Description & { packet: string | null, at: string }} NewDescription
 *   The words that are different, the packet of XML with them, or null for none, and the time.
 */

/**
 * Lists the fonts of a document as it was opened.
 *
 * @param {number} id The document.
 * @param {string | null} password Its password, when it has one.
 * @returns {Promise<Font[]>} The fonts by their names.
 * @throws {import('./call.js').NativeError} `PDF_NOT_EDITABLE` or `ENGINE_FAILED`.
 */
export function readFonts(id, password) {
  return callNative('read_fonts', { id, password }, v.array(fontSchema));
}

/**
 * Asks where to save, writes the document there with another description and opens the new file.
 *
 * @param {import('./marks.js').Source} source The document with its changes.
 * @param {NewDescription} description What it says.
 * @param {string} name Suggested name.
 * @returns {Promise<import('./documents.js').Opened>} The new file; empty when the person cancels.
 * @throws {import('./call.js').NativeError} `PDF_NOT_EDITABLE`, `ENGINE_FAILED`,
 *   `OUTPUT_NOT_VALID` or `FILE_NOT_SAVED`. There is no new file then.
 */
export function describeDocument(source, description, name) {
  return callNative('describe_document', { source, description, name }, openedSchema);
}
