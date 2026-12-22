/**
 * @file Writes problems of the interface to the log on this computer.
 */
import * as v from 'valibot';
import { callNative } from './call.js';

/**
 * Writes a problem to the log. Never fails: when the log cannot be reached, the problem goes to the
 * developer console. Do not put document text in the error.
 *
 * @param {string} place Where it happened, for example `window`.
 * @param {unknown} error What was thrown.
 * @returns {Promise<void>} Resolves when it is written.
 */
export async function logProblem(place, error) {
  const detail = error instanceof Error ? `${error}\n${error.stack ?? ''}` : String(error);
  try {
    await callNative('log_problem', { message: `${place}: ${detail}` }, v.null());
  } catch (cause) {
    // eslint-disable-next-line no-console -- The last place left to report it.
    console.error(place, error, cause);
  }
}
