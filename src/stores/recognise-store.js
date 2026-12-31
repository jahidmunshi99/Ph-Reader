/**
 * @file Recognizing text as jobs: pages are read in the background while the person goes on, and the
 * result is saved as a new file. Nothing is kept of a job that was cancelled.
 */
import { create } from 'zustand';
import { logProblem } from '../services/native/log.js';
import { saveRecognized, saveText } from '../services/native/recognition.js';
import { addDocuments, useDocumentsStore } from './documents-store.js';
import { sourceOf, startEdits } from './edits-store.js';
import { expectPassword } from './loading.js';

/**
 * @typedef {import('../services/native/recognition.js').Line} Line
 * @typedef {import('../services/native/recognition.js').Language} Language
 * @typedef {import('../services/pdf/recognition.js').Quality} Quality
 *
 * @typedef {object} Wishes What the person chose.
 * @property {Language[]} languages The languages of the pages.
 * @property {number[]} pages The pages, by their position.
 * @property {'pdf' | 'text'} result A searchable PDF, or plain text.
 * @property {Quality} quality How exact.
 *
 * @typedef {object} JobPage
 * @property {number} position Where the page was when the job began.
 * @property {number} page Its lasting number.
 * @property {'waiting' | 'running' | 'done' | 'empty' | 'failed'} state How far it is; `empty` when
 *   there is no text on it.
 * @property {number | null} confidence How sure the text is, from 0 to 100.
 *
 * @typedef {object} Job
 * @property {number} id Its number.
 * @property {number} documentId The document.
 * @property {string} name Name of the document.
 * @property {Omit<Wishes, 'pages'>} wishes What was chosen.
 * @property {JobPage[]} pages The pages.
 * @property {'running' | 'ready' | 'saving' | 'saved' | 'empty' | 'failed' | 'cancelled'} state How
 *   far it is. `ready` waits for a place to save, `empty` found no text at all, and `failed` could
 *   read no page.
 * @property {number} startedAt When it began, in milliseconds.
 * @property {number | null} minutesLeft About how long it still takes, or null while that is not known.
 * @property {number | null} finishedAt When it was over.
 * @property {string | null} problem Code of the error of the last saving.
 * @property {{ id: number | null, name: string } | null} made The new file; plain text has no number.
 * @property {number | null} file Number of the new file for `showFile`.
 *
 * @typedef {object} RecogniseState
 * @property {Job[]} jobs All jobs since the app was started, the newest first.
 * @property {boolean} isListOpen Whether Process shows the list of pages.
 * @property {number | null} closedNote The job whose message was closed.
 * @property {number[] | null} wishedPages Pages that the dialog should begin with.
 */

/** Pages that are read beside each other. More make the rest of the computer slow. */
const AT_ONCE = Math.min(3, Math.max(1, (globalThis.navigator?.hardwareConcurrency ?? 2) - 1));

/** @type {RecogniseState} */
export const INITIAL_RECOGNISE = {
  jobs: [],
  isListOpen: true,
  closedNote: null,
  wishedPages: null,
};

export const useRecogniseStore = create(() => INITIAL_RECOGNISE);

const { setState: set, getState: get } = useRecogniseStore;

/**
 * What only a job itself needs. It is gone when the job is over.
 *
 * @typedef {object} Work
 * @property {AbortController} stop Stops it.
 * @property {import('../services/native/marks.js').Source | null} source The document as it was.
 * @property {Map<number, Line[]>} lines The lines of each page, by its position.
 */

/** @type {Map<number, Work>} */
const works = new Map();
let nextId = 1;

/**
 * Tells if a job still needs its document.
 *
 * @param {Job} job The job.
 * @returns {boolean} True until it is saved, cancelled or without a result.
 */
export function isOpenJob({ state }) {
  return state === 'running' || state === 'ready' || state === 'saving';
}

/**
 * Finds the last job of a document that was not cancelled.
 *
 * @param {RecogniseState} state The store.
 * @param {number | undefined} documentId The document.
 * @returns {Job | null} The job.
 */
export function jobOf({ jobs }, documentId) {
  return jobs.find((job) => job.documentId === documentId && job.state !== 'cancelled') ?? null;
}

useDocumentsStore.subscribe(({ documents }, before) => {
  if (documents === before.documents) return;
  const open = new Set(documents.map(({ id }) => id));
  for (const job of get().jobs) {
    if (isOpenJob(job) && job.state !== 'saving' && !open.has(job.documentId)) cancelJob(job.id);
  }
});

/**
 * Changes a job.
 *
 * @param {number} id The job.
 * @param {Partial<Job>} change What is different.
 */
function patch(id, change) {
  set(({ jobs }) => ({
    jobs: jobs.map((job) => {
      if (job.id !== id) return job;
      const next = { ...job, ...change };
      return isOpenJob(next) ? next : { ...next, finishedAt: next.finishedAt ?? Date.now() };
    }),
  }));
}

/**
 * Changes a page of a job.
 *
 * @param {number} id The job.
 * @param {number} position The page.
 * @param {Partial<JobPage>} change What is different.
 */
function patchPage(id, position, change) {
  set(({ jobs }) => ({
    jobs: jobs.map((job) =>
      job.id === id
        ? {
            ...job,
            pages: job.pages.map((page) =>
              page.position === position ? { ...page, ...change } : page,
            ),
          }
        : job,
    ),
  }));
}

const findJob = (/** @type {number} */ id) => get().jobs.find((job) => job.id === id);

/**
 * Begins a job for a document. At its end it asks where to save.
 *
 * @param {import('./documents-store.js').OpenDocument} document The document.
 * @param {Wishes} wishes What the person chose.
 * @returns {Promise<void>} Resolves when all pages were read and the file is saved, or it was stopped.
 */
export async function startJob({ id: documentId, name }, { pages, ...wishes }) {
  const id = nextId++;
  /** @type {Work} */
  const work = { stop: new AbortController(), source: null, lines: new Map() };
  works.set(id, work);
  /** @type {Job} */
  const job = {
    id,
    documentId,
    name,
    wishes,
    pages: pages.map((position) => ({
      position,
      page: position,
      state: 'waiting',
      confidence: null,
    })),
    state: 'running',
    startedAt: Date.now(),
    minutesLeft: null,
    finishedAt: null,
    problem: null,
    made: null,
    file: null,
  };
  set(({ jobs }) => ({ jobs: [job, ...jobs], isListOpen: true, wishedPages: null }));
  try {
    await readPages(job, work);
  } catch (error) {
    if (work.stop.signal.aborted) return;
    works.delete(id);
    patch(id, { state: 'failed', problem: codeOf(error) });
    void logProblem('recognition', error);
    return;
  }
  const done = findJob(id)?.pages ?? [];
  if (done.some(({ state }) => state === 'done')) {
    patch(id, { state: 'ready' });
    await saveJob(id);
    return;
  }
  works.delete(id);
  patch(id, { state: done.some(({ state }) => state === 'failed') ? 'failed' : 'empty' });
}

const codeOf = (/** @type {unknown} */ error) =>
  /** @type {{ code?: string }} */ (error).code ?? 'INTERNAL';

/**
 * Reads the pages of a job, a few beside each other. One that cannot be read does not stop the others.
 *
 * @param {Job} job The job.
 * @param {Work} work Takes the lines.
 * @returns {Promise<void>} Resolves when no page waits any more.
 */
async function readPages({ id, documentId, pages, wishes }, work) {
  const { signal } = work.stop;
  await startEdits(documentId);
  const [source, { getPdf }, { openChanged }, { recognizeOnPage }, { confidenceOf }] =
    await Promise.all([
      sourceOf(documentId),
      import('../services/pdf/engine.js'),
      import('../features/reader/open-changed.js'),
      import('../services/pdf/recognition.js'),
      import('../services/pdf/recognized-lines.js'),
    ]);
  work.source = source;
  const { order } = source.changes;
  if (order) {
    for (const { position } of pages) {
      patchPage(id, position, { page: order[position - 1]?.page ?? position });
    }
  }
  const changed = await openChanged(documentId, source);
  try {
    signal.throwIfAborted();
    const pdf = changed?.pdf ?? getPdf(documentId);
    if (!pdf) throw new Error('The document is closed');
    const waiting = pages.map(({ position }) => position);
    const readNext = async () => {
      for (let position = waiting.shift(); position; position = waiting.shift()) {
        patchPage(id, position, { state: 'running' });
        try {
          const lines = await recognizeOnPage(pdf, position, {
            languages: wishes.languages,
            quality: wishes.quality,
            isOnlyNew: wishes.result === 'pdf',
            signal,
          });
          signal.throwIfAborted();
          work.lines.set(position, lines);
          const confidence = confidenceOf(lines);
          patchPage(id, position, { state: confidence === null ? 'empty' : 'done', confidence });
        } catch (error) {
          signal.throwIfAborted();
          patchPage(id, position, { state: 'failed' });
          void logProblem('recognition of a page', error);
        }
        estimate(id);
      }
    };
    await Promise.all(Array.from({ length: Math.min(AT_ONCE, pages.length) }, readNext));
  } finally {
    changed?.close().catch((error) => logProblem('recognition', error));
  }
}

/**
 * Counts the pages of a job that are over, also those that could not be read.
 *
 * @param {Job} job The job.
 * @returns {number} How many.
 */
export function countRead({ pages }) {
  return pages.filter(({ state }) => state !== 'waiting' && state !== 'running').length;
}

/**
 * Works out how long a job still takes, from the time that its pages took so far.
 *
 * @param {number} id The job.
 */
function estimate(id) {
  const job = findJob(id);
  if (job?.state !== 'running') return;
  const read = countRead(job);
  const each = (Date.now() - job.startedAt) / read;
  patch(id, { minutesLeft: (each * (job.pages.length - read)) / 60_000 });
}

/**
 * Asks where to save the result and writes it. A new PDF is opened. After a problem, or when the
 * person cancels, it can be called again.
 *
 * @param {number} id The job.
 * @returns {Promise<void>} Resolves when it is saved or not; the job says which.
 */
export async function saveJob(id) {
  const job = findJob(id);
  const work = works.get(id);
  if (job?.state !== 'ready' || !work?.source) return;
  const { documentId, wishes } = job;
  const stem = job.name.replace(/\.pdf$/i, '');
  patch(id, { state: 'saving', problem: null });
  try {
    /** @type {Job['made']} */
    let made = null;
    /** @type {number | null} */
    let file = null;
    if (wishes.result === 'text') {
      const { toPlainText } = await import('../services/pdf/recognized-lines.js');
      const pages = job.pages.map(({ position }) => work.lines.get(position) ?? []);
      const saved = await saveText(documentId, `${stem}.txt`, toPlainText(pages));
      if (saved) {
        made = { id: null, name: saved.name };
        file = saved.file;
      }
    } else {
      const texts = [...work.lines]
        .filter(([, lines]) => lines.length > 0)
        .map(([page, lines]) => ({
          page,
          lines: lines.map(({ start, end, height, words }) => ({
            start,
            end,
            height,
            words: words.map(({ text, from, to }) => ({ text, from, to })),
          })),
        }));
      const password = work.source.password;
      const opened = await saveRecognized(work.source, texts, `${stem} (searchable).pdf`);
      const document = opened.documents[0];
      if (document) {
        made = { id: document.id, name: document.name };
        file = opened.file;
        if (password !== null) expectPassword(document.id, password);
        addDocuments(opened);
      }
    }
    if (made) works.delete(id);
    patch(id, made ? { state: 'saved', made, file } : { state: 'ready' });
  } catch (error) {
    patch(id, { state: 'ready', problem: codeOf(error) });
    void logProblem('recognition', error);
  }
  // It can have been closed while the dialog was open.
  const isGone = !useDocumentsStore.getState().documents.some((item) => item.id === documentId);
  if (isGone && findJob(id)?.state === 'ready') cancelJob(id);
}

/**
 * Stops a job and forgets what it has read.
 *
 * @param {number} id The job.
 */
export function cancelJob(id) {
  const job = findJob(id);
  if (!job || !isOpenJob(job) || job.state === 'saving') return;
  works.get(id)?.stop.abort();
  works.delete(id);
  patch(id, { state: 'cancelled' });
}

/**
 * Tells if text is being recognized now. One job at a time is enough for a computer.
 *
 * @returns {boolean} False also while a result waits for its place.
 */
export function isRecognising() {
  return get().jobs.some(({ state }) => state === 'running' || state === 'saving');
}

/** Takes jobs that are over from the list. */
export function clearFinished() {
  set(({ jobs }) => ({ jobs: jobs.filter(isOpenJob) }));
}
