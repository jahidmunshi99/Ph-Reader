/**
 * @file Keeps the unsaved changes of all documents on this computer while the person works, and brings
 * them back after a crash. Kept work goes away when it is saved or given up, never by itself.
 *
 * Nothing is kept of a document that needs a password, or that has pages of one: its changes would be
 * on the disk without that protection. Marks for redaction are not kept either, because they name what
 * must not be seen.
 */
import { create } from 'zustand';
import { NativeError } from '../services/native/call.js';
import { logProblem } from '../services/native/log.js';
import { drawPicture, showPicture } from '../services/marks/pictures.js';
import {
  discardWork,
  forgetWork,
  keepWork,
  listWork,
  readKeptPicture,
  restoreWork,
} from '../services/native/recovery.js';
import { readSummary, readWork, summarize, writeWork } from '../services/recovery/work.js';
import { closeDocumentFile } from '../services/native/documents.js';
import { addDocuments, closeDocument, useDocumentsStore } from './documents-store.js';
import { hasChanges, restoreEdits, startEdits, useEditsStore } from './edits-store.js';
import { passwordOf } from './loading.js';
import { useSettingsStore } from './settings-store.js';
import { closeSources, takeSources } from './sources-store.js';

/**
 * @typedef {object} KeptWork Work from before a crash.
 * @property {number} number Its number on the native side.
 * @property {string} name Name of the document.
 * @property {string} keptAt When it was kept.
 * @property {import('../services/recovery/work.js').Summary} summary How much was changed.
 *
 * @typedef {object} RecoveryState
 * @property {KeptWork[]} offers The work that waits for a decision, the newest first.
 * @property {boolean} isHidden Whether the person closed the short message beside a document. Home
 *   still shows the list.
 * @property {boolean} isBusy Whether work is being restored or discarded now.
 * @property {string[]} failed Names of the documents that could not be restored the last time.
 * @property {boolean} isKeeping False when the last changes could not be kept.
 */

/** @type {RecoveryState} */
export const INITIAL_RECOVERY = {
  offers: [],
  isHidden: false,
  isBusy: false,
  failed: [],
  isKeeping: true,
};

export const useRecoveryStore = create(() => INITIAL_RECOVERY);

const { setState: set, getState: get } = useRecoveryStore;

/** The longest that a change is only in memory, in milliseconds. */
const PAUSE = 1500;
/** The longest that closing the window waits for the disk, in milliseconds. */
const PATIENCE = 5000;

/** Changes that will be kept soon. @type {Map<number, ReturnType<typeof setTimeout>>} */
const waiting = new Map();
/** Documents of which something is kept. @type {Set<number>} */
const kept = new Set();
/** Documents that are being brought back. Until then they look as if nothing was changed. */
/** @type {Set<number>} */
const returning = new Set();
/** The native side does one thing after the other, in the order of the changes. */
let queue = Promise.resolve();

/**
 * Does something after everything before it.
 *
 * @param {() => Promise<void>} work What to do.
 * @returns {Promise<void>} Resolves when it is done.
 */
function enqueue(work) {
  queue = queue.then(work).catch((error) => logProblem('recovery', error));
  return queue;
}

/**
 * Tells if the changes of a document may be on the disk.
 *
 * @param {number} id The document.
 * @returns {boolean} False when it or a file of its pages has a password, or the person does not want it.
 */
function mayKeep(id) {
  const { files = [] } = useEditsStore.getState()[id] ?? {};
  return (
    useSettingsStore.getState().settings.keepUnsaved &&
    [id, ...files].every((file) => passwordOf(file) === null)
  );
}

/**
 * Keeps the changes of a document as they are now.
 *
 * @param {number} id The document.
 * @returns {Promise<void>} Resolves when they are on the disk, or when the person was told that they
 *   are not.
 */
function keep(id) {
  clearTimeout(waiting.get(id));
  waiting.delete(id);
  return enqueue(async () => {
    const edits = useEditsStore.getState()[id];
    if (!edits || !hasChanges(id) || !mayKeep(id)) return;
    // Even when it fails, a part can be there.
    kept.add(id);
    try {
      const summary = JSON.stringify(summarize(edits));
      await keepWork(id, edits.files, writeWork(edits), summary);
      if (!get().isKeeping) set({ isKeeping: true });
    } catch (error) {
      if (error instanceof NativeError && error.code === 'NATIVE_UNAVAILABLE') return;
      // Closed meanwhile, so there is nothing left to keep.
      if (id in useEditsStore.getState()) set({ isKeeping: false });
      await logProblem('recovery', error);
    }
  });
}

/**
 * Removes what is kept of a document.
 *
 * @param {number} id The document.
 */
function forget(id) {
  clearTimeout(waiting.get(id));
  waiting.delete(id);
  void enqueue(async () => {
    // It can have new changes by now.
    if (!kept.has(id) || (id in useEditsStore.getState() && hasChanges(id) && mayKeep(id))) return;
    await forgetWork(id);
    kept.delete(id);
  });
}

/**
 * Keeps the changes of a document soon, or forgets them when there are none any more.
 *
 * @param {number} id The document.
 */
function follow(id) {
  if (returning.has(id)) return;
  if (!hasChanges(id) || !mayKeep(id)) forget(id);
  else if (!waiting.has(id))
    waiting.set(
      id,
      setTimeout(() => void keep(id), PAUSE),
    );
}

useEditsStore.subscribe((state, before) => {
  for (const key of new Set([...Object.keys(state), ...Object.keys(before)])) {
    const id = Number(key);
    const [now, old] = [state[id], before[id]];
    if (now === old) continue;
    if (!now) {
      if (!returning.has(id)) forget(id);
      continue;
    }
    const isSame =
      now.operations === old?.operations &&
      now.cursor === old.cursor &&
      now.saved === old.saved &&
      now.mayReplace === old.mayReplace;
    if (!isSame) follow(id);
  }
});

useSettingsStore.subscribe(({ settings }, before) => {
  if (settings.keepUnsaved === before.settings.keepUnsaved) return;
  for (const { id } of useDocumentsStore.getState().documents) follow(id);
});

/**
 * Tells if anything of the open documents is kept.
 *
 * @returns {boolean} True when it has to be removed before the app ends.
 */
export function hasKeptWork() {
  return kept.size > 0;
}

/** Keeps all changes at once, before the window is drawn again. */
export async function keepAllNow() {
  await Promise.all([...waiting.keys()].map(keep));
  await queue;
}

/**
 * Removes the kept work of all open documents, because the person has decided about each of them and the
 * app ends. Work that is still offered stays.
 *
 * @returns {Promise<void>} Resolves when it is gone. A disk that does not answer cannot hold the window.
 */
export async function forgetAllWork() {
  for (const timer of waiting.values()) clearTimeout(timer);
  waiting.clear();
  const done = enqueue(async () => {
    for (const id of kept) {
      await forgetWork(id).catch((error) => logProblem('recovery', error));
    }
  });
  await Promise.race([done, new Promise((resolve) => setTimeout(resolve, PATIENCE))]);
}

/**
 * Finds work from before a crash. Call it once, before any document is opened.
 *
 * @returns {Promise<void>} Resolves when Home can offer it.
 */
export async function findWork() {
  try {
    const offers = await listWork();
    set({ offers: offers.map((offer) => ({ ...offer, summary: readSummary(offer.summary) })) });
  } catch (error) {
    await logProblem('recovery', error);
  }
}

/**
 * Brings work back, each in a tab with its changes, still unsaved.
 *
 * @param {number[]} numbers The work.
 * @returns {Promise<void>} Resolves when all of it is there or the window says what is not.
 */
export async function restore(numbers) {
  if (get().isBusy) return;
  set({ isBusy: true, failed: [] });
  // The newest one is first in the list, and the last one that is opened is shown.
  for (const number of numbers.toReversed()) {
    const offer = get().offers.find((item) => item.number === number);
    if (!offer) continue;
    try {
      await bringBack(number);
      set(({ offers }) => ({ offers: offers.filter((item) => item !== offer) }));
    } catch (error) {
      set(({ failed }) => ({ failed: [...failed, offer.name] }));
      await logProblem('recovery', error);
    }
  }
  set({ isBusy: false });
}

/**
 * Opens a document with its kept work.
 *
 * @param {number} number The work.
 * @throws {Error} When something of it cannot be read. Nothing of it is open then, and it stays kept.
 */
async function bringBack(number) {
  const { document, sources, pictures, edits, other } = await restoreWork(number);
  const { id } = document;
  const files = sources.map((source) => source.id);
  returning.add(id);
  try {
    const work = readWork(edits);
    const looks = await Promise.all(
      pictures.map(async (about) => drawPicture(await readKeptPicture(id, about))),
    );
    if (!(await takeSources(sources))) throw new Error('A file of added pages cannot be read');
    // The same file as it is now would only be confusing beside it.
    if (other !== null && !hasChanges(other)) closeDocument(other);
    addDocuments({ documents: [document], failures: [] });
    await untilReady(id);
    await startEdits(id);
    if (useEditsStore.getState()[id]?.state !== 'ready') throw new Error('It cannot be changed');
    looks.forEach((look, index) => showPicture(pictures[index]?.id ?? '', look));
    restoreEdits(id, { ...work, files, pictures: pictures.map((picture) => picture.id) });
    kept.add(id);
  } catch (error) {
    closeSources(files);
    if (useDocumentsStore.getState().documents.some((item) => item.id === id)) closeDocument(id);
    else await closeDocumentFile(id);
    throw error;
  } finally {
    returning.delete(id);
  }
}

/**
 * Waits until a document can be shown.
 *
 * @param {number} id The document.
 * @returns {Promise<void>} Resolves when it is ready.
 * @throws {Error} When it cannot be read or was closed.
 */
function untilReady(id) {
  return new Promise((resolve, reject) => {
    const look = () => {
      const { documents } = useDocumentsStore.getState();
      const state = documents.find((item) => item.id === id)?.state;
      if (state === 'opening') return;
      stop();
      if (state === 'ready') resolve();
      else reject(new Error(`The document is ${state ?? 'closed'}`));
    };
    const stop = useDocumentsStore.subscribe(look);
    look();
  });
}

/**
 * Removes all work that is offered.
 *
 * @returns {Promise<boolean>} False when it could not be removed.
 */
export async function discardAll() {
  set({ isBusy: true });
  try {
    await discardWork(get().offers.map(({ number }) => number));
    set({ offers: [], failed: [] });
    return true;
  } catch (error) {
    await logProblem('recovery', error);
    return false;
  } finally {
    set({ isBusy: false });
  }
}

/** Hides the short message about kept work. Home still offers it. */
export function hideOffer() {
  set({ isHidden: true });
}

/** Hides the message that changes are not being kept, until it happens again. */
export function closeKeepProblem() {
  set({ isKeeping: true });
}
