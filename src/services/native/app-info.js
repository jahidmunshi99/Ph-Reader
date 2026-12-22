/**
 * @file Reads which version of the app is running and on what system.
 */
import * as v from 'valibot';
import { callNative } from './call.js';

const appInfoSchema = v.object({
  version: v.pipe(v.string(), v.nonEmpty()),
  os: v.picklist(['macos', 'windows', 'linux']),
  arch: v.pipe(v.string(), v.nonEmpty()),
});

/** @typedef {v.InferOutput<typeof appInfoSchema>} AppInfo */

/**
 * Reads the app's version and system. Changes nothing.
 *
 * @returns {Promise<AppInfo>} Version, system and processor type.
 * @throws {import('./call.js').NativeError} When the native side cannot answer.
 */
export function getAppInfo() {
  return callNative('app_info', {}, appInfoSchema);
}
