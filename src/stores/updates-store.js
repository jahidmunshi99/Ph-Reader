/**
 * @file Updates of the app: what is known, what is new, and how far a download is. A check that nobody
 * asked for shows a message over the page and leaves a mark; it never opens a dialog.
 */
import { create } from 'zustand';
import { NativeError } from '../services/native/call.js';
import { logProblem } from '../services/native/log.js';
import {
  checkUpdate,
  downloadUpdate,
  installUpdate,
  loadUpdates,
  stopUpdate,
} from '../services/native/updates.js';
import { isExporting } from './export-store.js';
import { isRecognising } from './recognise-store.js';
import { settleAll } from './saving.js';
import { changeSettings, useSettingsStore } from './settings-store.js';
import { showDialog } from './window-store.js';

/**
 * @typedef {import('../services/native/updates.js').News} News
 * @typedef {import('../services/native/call.js').ErrorCode} ErrorCode
 *
 * @typedef {object} UpdatesState
 * @property {'idle' | 'checking' | 'upToDate' | 'available' | 'downloading' | 'ready' | 'installing' | 'failed'} step
 *   What is happening. `available` means that `news` is there.
 * @property {string | null} found The newer version, also when it is only known from an earlier check.
 * @property {News | null} news What is new in it.
 * @property {number} received Bytes of the download.
 * @property {ErrorCode | null} problem What went wrong. With `ready` it can be tried again.
 * @property {'check' | 'download' | 'install'} failedAt What was being done then.
 * @property {string | null} checkedAt When GitHub last answered.
 * @property {string | null} closedNotice The version whose message was closed since the app started.
 * @property {import('../services/native/updates.js').KnownUpdates['history']} history The versions
 *   that ran on this computer, the newest first.
 */

/** Between two looks at whether a check is due. The native side decides. */
const HOUR = 3_600_000;

/** @type {UpdatesState} */
export const INITIAL_UPDATES = {
  step: 'idle',
  found: null,
  news: null,
  received: 0,
  problem: null,
  failedAt: 'check',
  checkedAt: null,
  closedNotice: null,
  history: [],
};

export const useUpdatesStore = create(() => INITIAL_UPDATES);

const { setState: set, getState: get } = useUpdatesStore;

/**
 * Remembers a failure and writes it to the log.
 *
 * @param {UpdatesState['failedAt']} failedAt What was being done.
 * @param {unknown} error The error.
 * @param {UpdatesState['step']} [step] Where it goes on.
 */
async function fail(failedAt, error, step = 'failed') {
  const problem = error instanceof NativeError ? error.code : 'INTERNAL';
  set({ step, failedAt, problem });
  await logProblem('updates', error);
}

/** Reads what is known, and begins to look for updates when the person has agreed to that. */
export async function startUpdates() {
  try {
    set(await loadUpdates());
  } catch (error) {
    await logProblem('updates', error);
  }
  await checkQuietly();
  setInterval(() => void checkQuietly(), HOUR);
}

/** Asks for a newer version when it is allowed and due. Without an answer nothing is shown. */
async function checkQuietly() {
  const isIdle = () => ['idle', 'upToDate', 'available'].includes(get().step);
  if (!useSettingsStore.getState().settings.checkUpdates || !isIdle()) return;
  try {
    const { wasAsked, news, checkedAt } = await checkUpdate(true);
    if (wasAsked && isIdle()) showAnswer(news, checkedAt, 'idle');
  } catch {
    // The native side has written it to the log, and nobody waits for it.
  }
}

/**
 * Uses the answer to a check.
 *
 * @param {News | null} news The newer version.
 * @param {string | null} checkedAt When it was.
 * @param {'idle' | 'upToDate'} otherwise The step when there is none.
 */
function showAnswer(news, checkedAt, otherwise) {
  const found = news?.version ?? null;
  set({ news, found, checkedAt, step: news ? 'available' : otherwise, problem: null });
}

/** Asks for a newer version because the person wants to know. */
export async function checkNow() {
  if (['checking', 'downloading', 'installing'].includes(get().step)) return;
  set({ step: 'checking', problem: null });
  try {
    const { news, checkedAt } = await checkUpdate(false);
    showAnswer(news, checkedAt, 'upToDate');
  } catch (error) {
    await fail('check', error);
  }
}

/** Opens the dialog where the work is now. Without news it asks for some first. */
export function openUpdates() {
  showDialog('updates');
  if (['idle', 'upToDate', 'failed'].includes(get().step)) void checkNow();
}

/** Downloads the newer version. The dialog can be closed meanwhile. */
export async function download() {
  set({ step: 'downloading', received: 0, problem: null });
  try {
    const isComplete = await downloadUpdate((received) => {
      if (get().step === 'downloading') set({ received });
    });
    if (get().step === 'downloading') set({ step: isComplete ? 'ready' : 'available' });
  } catch (error) {
    await fail('download', error);
  }
}

/** Stops the download. The version can still be downloaded later. */
export async function stopDownload() {
  set({ step: 'available' });
  await stopUpdate().catch((error) => logProblem('updates', error));
}

/**
 * Tells why the app cannot restart now.
 *
 * @returns {boolean} True while files are being made, which would be lost.
 */
export function isBusyWithFiles() {
  return isExporting() || isRecognising();
}

/** Asks about unsaved changes, then installs the downloaded version, which starts by itself. */
export async function install() {
  if (isBusyWithFiles()) return;
  showDialog(null);
  if (!(await settleAll())) return;
  set({ step: 'installing', problem: null });
  showDialog('updates');
  try {
    await installUpdate();
  } catch (error) {
    // Closing the other window is enough to go on.
    const mayRepeat = error instanceof NativeError && error.code === 'OTHER_COPY_RUNNING';
    await fail('install', error, mayRepeat ? 'ready' : 'failed');
  }
}

/** Says nothing more about the version that was found. */
export function skipVersion() {
  showDialog(null);
  void changeSettings({ skippedUpdate: get().found });
}

/**
 * Switches the daily check on or off. The first one follows at once.
 *
 * @param {boolean} isOn Whether to check.
 */
export async function setAutomatic(isOn) {
  await changeSettings({ checkUpdates: isOn });
  if (isOn) await checkQuietly();
}

/**
 * Offers beta versions or not. What was found under the other rule is forgotten.
 *
 * @param {boolean} isOn Whether to offer them.
 */
export async function setBeta(isOn) {
  await changeSettings({ betaUpdates: isOn });
  if (['idle', 'upToDate', 'available', 'failed'].includes(get().step)) {
    set({ step: 'idle', news: null, found: null, problem: null });
  }
}

/** Closes the message about the version that was found, until the app starts again. */
export function closeNotice() {
  set({ closedNotice: get().found });
}

/**
 * Gives the version to tell the person about with a mark.
 *
 * @returns {string | null} The version, or null when there is none or it was skipped.
 */
export function waitingVersion() {
  const { found, step } = get();
  const isSkipped = found === useSettingsStore.getState().settings.skippedUpdate;
  return isSkipped && !['downloading', 'ready'].includes(step) ? null : found;
}
