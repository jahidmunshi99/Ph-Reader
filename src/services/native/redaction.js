/**
 * @file Takes parts of pages out of a document and writes the rest as a new file. The document itself
 * stays as it is.
 */
import * as v from 'valibot';
import { callNative } from './call.js';
import { openedSchema } from './documents.js';

const removedSchema = v.object({
  letters: v.number(),
  pictures: v.number(),
  drawings: v.number(),
  annotations: v.number(),
  samePictureOn: v.array(v.number()),
});

const redactedSchema = v.object({
  opened: openedSchema,
  removed: v.nullable(removedSchema),
  needsPictures: v.array(v.number()),
});

/**
 * @typedef {v.InferOutput<typeof removedSchema>} Removed How many letters went, how many pictures and
 *   drawings lost a part, how many comments, links and fields went, and pages that still show a
 *   picture of which a part was taken out on another page.
 *
 * @typedef {v.InferOutput<typeof redactedSchema>} Redacted The new file, which is missing when the
 *   person cancels, and what was taken out. When `needsPictures` lists pages, nothing was written,
 *   because these pages can only be cleaned as pictures of themselves.
 *
 * @typedef {object} Redaction What is taken out.
 * @property {{ page: number, rect: import('./marks.js').Mark['rect'] }[]} places The places. The pages
 *   are counted from 1 as they are in the new file.
 * @property {{ page: number, image: string }[]} flat Pages that become pictures, and the names of
 *   these.
 * @property {boolean} removesComments Whether comments on the places go.
 * @property {boolean} removesMetadata Whether the title, author and the like go.
 * @property {boolean} removesHidden Whether hidden layers and unseen text go from all pages.
 */

/**
 * Makes the new file, checks it, asks where to save it and opens it.
 *
 * @param {import('./marks.js').Source} source The document with its changes.
 * @param {Redaction} redaction What is taken out.
 * @param {string} name Suggested name.
 * @returns {Promise<Redacted>} What came of it.
 * @throws {import('./call.js').NativeError} `PDF_NOT_EDITABLE`, `ENGINE_FAILED`, `OUTPUT_NOT_VALID`
 *   or `FILE_NOT_SAVED`. There is no new file then.
 */
export function redactDocument(source, redaction, name) {
  return callNative('redact_document', { source, redaction, name }, redactedSchema);
}
