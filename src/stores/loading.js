/**
 * @file Reads files until they can be shown, and keeps their passwords as long as they are open. The
 * open documents and the files that only give pages both use it.
 */
import { closeDocumentFile } from '../services/native/documents.js';
import { logProblem } from '../services/native/log.js';

/**
 * @typedef {import('../services/pdf/engine.js').OpenErrorCode} OpenErrorCode
 *
 * @typedef {object} Loaded What is known about a file.
 * @property {'opening' | 'locked' | 'ready' | 'failed'} state How far it is. `locked` waits for a
 *   password.
 * @property {boolean} isPasswordWrong Whether the last password did not fit.
 * @property {boolean} isProtected Whether it needed a password.
 * @property {OpenErrorCode | null} problem Why it failed.
 * @property {number} pageCount Pages; 0 until it is ready.
 * @property {number} filePages Pages of the file itself, without what was changed since.
 * @property {boolean} mayComment Whether its author allows comments.
 * @property {boolean} mayEdit Whether its author allows changes of the pages.
 * @property {boolean} mayOrganize Whether its author allows moving, adding and removing pages.
 * @property {boolean} mayExtract Whether its author allows taking pages out of it.
 * @property {boolean} mayFill Whether its author allows filling in its form.
 */

/** @type {Loaded} */
export const NOT_LOADED = {
  state: 'opening',
  isPasswordWrong: false,
  isProtected: false,
  problem: null,
  pageCount: 0,
  filePages: 0,
  mayComment: false,
  mayEdit: false,
  mayOrganize: false,
  mayExtract: false,
  mayFill: false,
};

/** Functions that take the password, for the files that wait for one. */
const passwordTakers = new Map();

/**
 * Passwords of the open files. Saving needs them again. They are forgotten when the file is closed and
 * never written down.
 *
 * @type {Map<number, string>}
 */
const passwords = new Map();

/**
 * Loads PDF.js. It is large, so that happens with the first document and not with the window.
 *
 * @returns {Promise<typeof import('../services/pdf/engine.js')>} The adapter around it.
 */
export const loadEngine = () => import('../services/pdf/engine.js');

/**
 * Reads a file until it can be shown.
 *
 * @param {{ id: number, size: number }} file The open file.
 * @param {(change: Partial<Loaded>) => void} onChange Called whenever more is known, also long after
 *   opening when the file cannot be read any more.
 * @param {() => boolean} isWanted Tells if it is still open here.
 * @returns {Promise<void>} Resolves when it is ready or failed.
 */
export async function loadFile(file, onChange, isWanted) {
  const { id } = file;
  const fail = (/** @type {unknown} */ error) => {
    const code = /** @type {{ code?: OpenErrorCode }} */ (error).code ?? 'PDF_UNREADABLE';
    onChange({ state: 'failed', problem: code });
    const cause = error instanceof Error ? (error.cause ?? error) : error;
    void logProblem(`document (${code})`, cause);
  };
  try {
    const { openPdf, permissionsOf } = await loadEngine();
    if (!isWanted()) return;
    const pdf = await openPdf(file, {
      password: (give, isWrong) => {
        const known = passwords.get(id);
        // Programs may write one letter in another way than the keyboard does.
        const next = isWrong ? known?.normalize('NFKC') : known;
        if (next !== undefined && (!isWrong || next !== known)) {
          passwords.set(id, next);
          onChange({ isProtected: true });
          give(next);
          return;
        }
        passwordTakers.set(id, give);
        onChange({ state: 'locked', isPasswordWrong: isWrong, isProtected: true });
      },
      lost: fail,
    });
    const allowed = await permissionsOf(pdf);
    onChange({ state: 'ready', pageCount: pdf.numPages, filePages: pdf.numPages, ...allowed });
  } catch (error) {
    fail(error);
  }
}

/**
 * Tries a password. When it does not fit, the file asks again.
 *
 * @param {number} id The file.
 * @param {string} password What the person typed.
 * @returns {boolean} False when it does not wait for one.
 */
export function answerPassword(id, password) {
  const give = passwordTakers.get(id);
  if (!give) return false;
  passwordTakers.delete(id);
  passwords.set(id, password);
  give(password);
  return true;
}

/**
 * Remembers the password of a file that was just made here, so that opening it does not ask.
 *
 * @param {number} id The file, before it is loaded.
 * @param {string} password Its password.
 */
export function expectPassword(id, password) {
  passwords.set(id, password);
}

/**
 * Gives the password of an open file.
 *
 * @param {number} id The file.
 * @returns {string | null} The password, or null when it has none.
 */
export function passwordOf(id) {
  return passwords.get(id) ?? null;
}

/**
 * Closes a file and forgets its password.
 *
 * @param {number} id The file.
 */
export function freeFile(id) {
  passwordTakers.delete(id);
  passwords.delete(id);
  const free = async () => {
    const { closePdf } = await loadEngine();
    await closePdf(id);
    await closeDocumentFile(id);
  };
  free().catch((error) => logProblem('close', error));
}
