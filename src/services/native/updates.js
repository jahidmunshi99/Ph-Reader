/**
 * @file Looks for a newer version of the app and installs it. The native side checks its signature and
 * refuses a check that nobody asked for unless the person has agreed to such checks.
 */
import { Channel, isTauri } from '@tauri-apps/api/core';
import * as v from 'valibot';
import { callNative } from './call.js';

const time = v.nullable(v.pipe(v.string(), v.isoTimestamp()));
const version = v.pipe(v.string(), v.nonEmpty());

const knownSchema = v.object({
  checkedAt: time,
  found: v.nullable(version),
  history: v.array(v.object({ version, since: v.pipe(v.string(), v.isoTimestamp()) })),
});

const newsSchema = v.object({
  version,
  size: v.pipe(v.number(), v.integer(), v.minValue(1)),
  publishedAt: time,
  changes: v.object({ new: v.array(v.string()), fixed: v.array(v.string()) }),
});

const checkedSchema = v.object({
  wasAsked: v.boolean(),
  checkedAt: time,
  news: v.nullable(newsSchema),
});

/**
 * @typedef {v.InferOutput<typeof knownSchema>} KnownUpdates What is known without asking anybody:
 *   when GitHub last answered, the newer version it had, and the versions that ran here.
 * @typedef {v.InferOutput<typeof newsSchema>} News A newer version and what is different in it.
 * @typedef {v.InferOutput<typeof checkedSchema>} CheckedUpdate The answer to a check.
 */

/**
 * Reads what is known about updates. Uses no network.
 *
 * @returns {Promise<KnownUpdates>} What is known.
 * @throws {import('./call.js').NativeError} When the database cannot be used.
 */
export function loadUpdates() {
  return callNative('load_updates', {}, knownSchema);
}

/**
 * Asks GitHub for a newer version.
 *
 * @param {boolean} isAutomatic Whether nobody asked for it. Then it is only done when the settings
 *   allow it and a day has passed, and a skipped version is left out.
 * @returns {Promise<CheckedUpdate>} The answer.
 * @throws {import('./call.js').NativeError} `UPDATE_UNREACHABLE` without a useful answer.
 */
export function checkUpdate(isAutomatic) {
  return callNative('check_update', { isAutomatic }, checkedSchema);
}

/**
 * Downloads the version that was found and checks its signature.
 *
 * @param {(received: number) => void} onProgress Gets the bytes that are there. When it is the whole
 *   size, the signature is being checked.
 * @returns {Promise<boolean>} False when it was stopped.
 * @throws {import('./call.js').NativeError} `UPDATE_NOT_VERIFIED` when the signature is not right,
 *   `UPDATE_UNREACHABLE` when the download breaks off, `APP_NOT_INSTALLED` when this app cannot be
 *   replaced where it is.
 */
export function downloadUpdate(onProgress) {
  // Without the native side there is no channel either, and the call says so.
  const channel = isTauri() ? new Channel(onProgress) : null;
  return callNative('download_update', { onProgress: channel }, v.boolean());
}

/**
 * Stops the download.
 *
 * @returns {Promise<null>} Resolves when it is told to stop.
 */
export function stopUpdate() {
  return callNative('stop_update', {}, v.null());
}

/**
 * Installs the downloaded version and starts it, which ends this one. Settle all documents before.
 *
 * @returns {Promise<null>} Resolves shortly before the app ends, or not at all.
 * @throws {import('./call.js').NativeError} `UPDATE_NOT_INSTALLED`, `UPDATE_NOT_VERIFIED`, or
 *   `OTHER_COPY_RUNNING`. The old version is still there and goes on.
 */
export function installUpdate() {
  return callNative('install_update', {}, v.null());
}
