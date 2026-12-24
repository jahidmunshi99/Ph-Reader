/**
 * @file Asks the native side to check the digital signatures of a document. Every signature has
 * several answers of its own. Nothing is asked on the internet.
 */
import * as v from 'valibot';
import { callNative } from './call.js';

const rectSchema = v.tuple([v.number(), v.number(), v.number(), v.number()]);

const changedSchema = v.object({
  added: v.number(),
  edited: v.number(),
  removed: v.number(),
  fields: v.number(),
  signatures: v.number(),
  pages: v.array(v.number()),
  pageCount: v.nullable(v.tuple([v.number(), v.number()])),
  properties: v.boolean(),
  proofs: v.boolean(),
  other: v.boolean(),
  places: v.array(
    v.object({ page: v.number(), rect: rectSchema, isField: v.boolean(), author: v.string() }),
  ),
});

const signatureSchema = v.object({
  field: v.string(),
  page: v.nullable(v.number()),
  rect: rectSchema,
  kind: v.picklist(['approval', 'certification', 'time']),
  signer: v.string(),
  reason: v.string(),
  location: v.string(),
  time: v.string(),
  revision: v.nullable(v.number()),
  integrity: v.picklist(['intact', 'weak', 'broken', 'partial', 'unsupported']),
  identity: v.picklist(['trusted', 'trustedBefore', 'otherPurpose', 'unknown']),
  root: v.string(),
  validity: v.picklist(['valid', 'validNow', 'notValid', 'unknown']),
  isOver: v.boolean(),
  stamping: v.picklist(['none', 'trusted', 'unknown', 'broken']),
  timeService: v.string(),
  certificate: v.nullable(
    v.object({
      subject: v.string(),
      organization: v.string(),
      issuer: v.string(),
      serial: v.string(),
      from: v.string(),
      until: v.string(),
      fingerprint: v.string(),
    }),
  ),
  changed: v.nullable(changedSchema),
  allowed: v.nullable(v.picklist(['nothing', 'forms', 'comments'])),
  isAgainst: v.boolean(),
});

const signaturesSchema = v.object({
  signatures: v.array(signatureSchema),
  revisions: v.array(
    v.object({
      end: v.number(),
      pages: v.nullable(v.number()),
      changed: v.nullable(changedSchema),
      time: v.string(),
    }),
  ),
  hasMore: v.boolean(),
});

/**
 * @typedef {v.InferOutput<typeof changedSchema>} Changed What is different after a version. The
 *   places are of new and different comments and fields.
 *
 * @typedef {v.InferOutput<typeof signatureSchema>} Signature A signature with the answers about it.
 *   `revision` is an index, and pages count from 1.
 *
 * @typedef {v.InferOutput<typeof signaturesSchema>} Signatures All of a file, the oldest first. A
 *   revision is the start of the file up to `end`.
 */

/**
 * Checks the signatures of a document as it was opened.
 *
 * @param {number} id The document.
 * @param {string | null} password Its password.
 * @returns {Promise<Signatures>} What was found.
 * @throws {import('./call.js').NativeError} `PDF_NOT_EDITABLE` or `ENGINE_FAILED`.
 */
export function readSignatures(id, password) {
  return callNative('read_signatures', { id, password }, signaturesSchema);
}
