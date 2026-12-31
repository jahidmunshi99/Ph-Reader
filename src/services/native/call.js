/**
 * @file The one place where the interface calls the native side. Every answer is checked against a
 * schema and every failure becomes a `NativeError` with a stable code (see `API_REFERENCE.md`).
 */
import { invoke, isTauri } from '@tauri-apps/api/core';
import * as v from 'valibot';

/** Codes the native side can return, in step with `src-tauri/src/errors/mod.rs`. */
const NATIVE_CODES = /** @type {const} */ ([
  'INTERNAL',
  'STORAGE',
  'FILE_NOT_FOUND',
  'PERMISSION_DENIED',
  'FILE_UNREADABLE',
  'FILE_NOT_SAVED',
  'LINK_NOT_ALLOWED',
  'DISK_FULL',
  'FILE_CHANGED',
  'PDF_NOT_EDITABLE',
  'ENGINE_FAILED',
  'OUTPUT_NOT_VALID',
  'OFFICE_NOT_FOUND',
  'OFFICE_FAILED',
  'PRINTER_FAILED',
  'UPDATE_UNREACHABLE',
  'UPDATE_NOT_VERIFIED',
  'UPDATE_NOT_INSTALLED',
  'APP_NOT_INSTALLED',
  'OTHER_COPY_RUNNING',
]);

const nativeErrorSchema = v.object({
  code: v.picklist(NATIVE_CODES),
  message: v.string(),
  space: v.optional(v.tuple([v.number(), v.number()])),
});

/**
 * @typedef {(typeof NATIVE_CODES)[number] | 'NATIVE_UNAVAILABLE' | 'INVALID_RESPONSE'} ErrorCode
 */

/** A failed native call. `code` chooses the text for the user; `message` is for developers. */
export class NativeError extends Error {
  /**
   * @param {ErrorCode} code Stable code, also the key of the text in `locales`.
   * @param {string} message Technical detail in English. Never shown to the user.
   * @param {ErrorOptions} [options] The original error, if there is one.
   * @param {[free: number, needed: number]} [space] Bytes on the disk, for `DISK_FULL`.
   */
  constructor(code, message, options, space) {
    super(message, options);
    this.name = 'NativeError';
    this.code = code;
    this.space = space ?? null;
  }
}

/**
 * Calls a native command and checks its answer.
 *
 * @template {v.GenericSchema} Schema
 * @param {string} command Name of the Tauri command.
 * @param {Record<string, unknown> | Uint8Array} args Arguments, already valid for the command, or
 *   bytes when that is all it takes.
 * @param {Schema} schema What the answer must look like.
 * @param {Record<string, string>} [headers] What is sent beside bytes; only ASCII.
 * @returns {Promise<v.InferOutput<Schema>>} The checked answer.
 * @throws {NativeError} When the native side is missing, refuses, or answers something else.
 */
export async function callNative(command, args, schema, headers) {
  if (!isTauri()) throw new NativeError('NATIVE_UNAVAILABLE', `${command}: not running in Tauri`);

  let answer;
  try {
    answer = await invoke(command, args, headers && { headers });
  } catch (cause) {
    const known = v.safeParse(nativeErrorSchema, cause);
    if (known.success) {
      const { code, message, space } = known.output;
      throw new NativeError(code, `${command}: ${message}`, { cause }, space);
    }
    throw new NativeError('INTERNAL', `${command}: ${String(cause)}`, { cause });
  }

  const checked = v.safeParse(schema, answer);
  if (!checked.success) {
    throw new NativeError('INVALID_RESPONSE', `${command}: ${v.summarize(checked.issues)}`);
  }
  return checked.output;
}
