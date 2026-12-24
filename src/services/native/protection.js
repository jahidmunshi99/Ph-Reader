/**
 * @file Reads how a document is protected and writes new files with a password or permissions. The
 * document itself stays as it is. Passwords are only passed on.
 */
import * as v from 'valibot';
import { callNative } from './call.js';
import { openedSchema } from './documents.js';

const permissionsSchema = v.object({
  print: v.boolean(),
  copy: v.boolean(),
  comment: v.boolean(),
  fill: v.boolean(),
  change: v.boolean(),
});

const protectionSchema = v.object({
  encryption: v.picklist(['none', 'rc4', 'aes128', 'aes256', 'other']),
  needsPassword: v.boolean(),
  permissions: permissionsSchema,
  isOwner: v.boolean(),
  mayChange: v.boolean(),
});

/**
 * @typedef {v.InferOutput<typeof permissionsSchema>} Permissions What the author allows: printing,
 *   taking things out, comments, filling in forms, and changing the pages.
 *
 * @typedef {v.InferOutput<typeof protectionSchema>} Protection How a file is encrypted, whether it
 *   needs a password to open, what is allowed, whether the password was the one for the permissions,
 *   and whether who knows it may change all that.
 *
 * @typedef {object} Wanted How a new file is protected.
 * @property {string | null} password Opens it; null when it needs none.
 * @property {Permissions} permissions What is allowed.
 * @property {string | null} ownerPassword For changing the permissions. Needed when something is not
 *   allowed, and never the same as `password`.
 */

/**
 * Reads how a document is protected.
 *
 * @param {number} id The document.
 * @param {string | null} password One of its passwords.
 * @returns {Promise<Protection | null>} Null when the password does not fit.
 * @throws {import('./call.js').NativeError} `PDF_NOT_EDITABLE` or `ENGINE_FAILED`.
 */
export function inspectProtection(id, password) {
  return callNative('inspect_protection', { id, password }, v.nullable(protectionSchema));
}

/**
 * Asks where to save, writes the document there with another protection and opens the new file.
 *
 * @param {import('./marks.js').Source} source The document with its changes, and a password that may
 *   change the protection.
 * @param {Wanted} protection How the new file is protected.
 * @param {string} name Suggested name.
 * @returns {Promise<import('./documents.js').Opened>} The new file; empty when the person cancels.
 * @throws {import('./call.js').NativeError} `PDF_NOT_EDITABLE`, `ENGINE_FAILED`,
 *   `OUTPUT_NOT_VALID` or `FILE_NOT_SAVED`. There is no new file then.
 */
export function protectDocument(source, protection, name) {
  return callNative('protect_document', { source, protection, name }, openedSchema);
}
