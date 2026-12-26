/**
 * @file Exports that take a while: pictures of pages, the pictures inside a document, and office files
 * that LibreOffice converts. One runs at a time, in a dialog or in the background. Files that are
 * finished are kept when the person stops it.
 */
import { create } from 'zustand';
import { convertOffice, savePicture, stopOffice } from '../services/native/conversion.js';
import { closeDocumentFile } from '../services/native/documents.js';
import { logProblem } from '../services/native/log.js';
import { nameFor, stemOf, writeNumber } from '../services/export/names.js';
import { addDocuments, useDocumentsStore } from './documents-store.js';
import { showDialog, useWindowStore } from './window-store.js';

/**
 * @typedef {'pages' | 'pictures' | 'office'} ExportKind Pages as images, the images inside a document,
 *   or an office file that becomes a PDF.
 *
 * @typedef {object} ExportJob
 * @property {number} id Its number.
 * @property {ExportKind} kind What is made.
 * @property {string} name Name of the document or file that it is made from.
 * @property {number | null} documentId The document, or null for an office file.
 * @property {number[]} pages The pages, by their position; empty for an office file.
 * @property {number} read How many of them are over.
 * @property {number} unread How many of them could not be read.
 * @property {number} count The new files so far.
 * @property {string} folder Where they are, as the person knows it.
 * @property {number | null} file Number of the last one for `showFile`, or of the new document.
 * @property {{ id: number, name: string } | null} opened The new document of an office file.
 * @property {'running' | 'saved' | 'empty' | 'failed' | 'cancelled'} state How far it is. `empty` is a
 *   document without images, and `failed` stopped before its end.
 * @property {string | null} problem Code of the error that stopped it.
 * @property {number} startedAt When it began, in milliseconds.
 * @property {number | null} finishedAt When it was over.
 *
 * @typedef {{ id: number, name: string, size: number }} OfficeFile An open office file.
 *
 * @typedef {object} ExportState
 * @property {ExportJob[]} jobs All exports since the app was started, the newest first.
 * @property {number | null} shownId The one that the dialog shows. The others run in the background.
 * @property {number | null} noteId One that ended in the background, until its message is closed.
 * @property {OfficeFile | null} officeFile What the person chose to convert.
 *
 * @typedef {import('./documents-store.js').OpenDocument} OpenDocument
 */

/** @type {ExportState} */
export const INITIAL_EXPORT = { jobs: [], shownId: null, noteId: null, officeFile: null };

export const useExportStore = create(() => INITIAL_EXPORT);

const { setState: set, getState: get } = useExportStore;

/** Stops the export that runs. */
let stop = new AbortController();
let nextId = 1;

const findJob = (/** @type {number} */ id) => get().jobs.find((job) => job.id === id);

/**
 * Tells if an export is running.
 *
 * @param {ExportJob} job The export.
 * @returns {boolean} False when it is over.
 */
export const isRunning = ({ state }) => state === 'running';

/**
 * Tells if anything is exported now.
 *
 * @returns {boolean} True while a second export must wait.
 */
export function isExporting() {
  return get().jobs.some(isRunning);
}

useDocumentsStore.subscribe(({ documents }, before) => {
  if (documents === before.documents) return;
  const job = get().jobs.find(isRunning);
  if (!job || job.documentId === null) return;
  if (!documents.some(({ id }) => id === job.documentId)) stopExport(job.id);
});

/**
 * Changes an export. When it ends in the background, the window says so.
 *
 * @param {number} id The export.
 * @param {Partial<ExportJob>} change What is different.
 */
function patch(id, change) {
  const job = findJob(id);
  if (!job) return;
  const next = { ...job, ...change };
  const isEnd = isRunning(job) && !isRunning(next);
  if (isEnd) next.finishedAt = Date.now();
  set(({ jobs, shownId, noteId }) => ({
    jobs: jobs.map((item) => (item.id === id ? next : item)),
    noteId: isEnd && shownId !== id && next.state !== 'cancelled' ? id : noteId,
  }));
}

/**
 * Puts an export on the list and shows its dialog.
 *
 * @param {Pick<ExportJob, 'kind' | 'name' | 'documentId' | 'pages' | 'folder'>} about What it is.
 * @returns {number} Its number.
 */
function begin(about) {
  const id = nextId++;
  stop = new AbortController();
  /** @type {ExportJob} */
  const job = {
    ...about,
    id,
    read: 0,
    unread: 0,
    count: 0,
    file: null,
    opened: null,
    state: 'running',
    problem: null,
    startedAt: Date.now(),
    finishedAt: null,
  };
  set(({ jobs }) => ({ jobs: [job, ...jobs], shownId: id, noteId: null }));
  showDialog('exportProgress');
  return id;
}

const codeOf = (/** @type {unknown} */ error) =>
  /** @type {{ code?: string }} */ (error).code ?? 'INTERNAL';

/**
 * Goes through pages and writes the pictures that come from them. A page that cannot be read does not
 * stop the others, but a folder that cannot be written does.
 *
 * @param {number} id The export.
 * @param {(pdf: import('../services/pdf/engine.js').Pdf, position: number, signal: AbortSignal) => AsyncGenerator<{ name: string, content: Uint8Array }, void, void>} make
 *   Makes the pictures of a page.
 * @returns {Promise<void>} Resolves when it is over; the export says how it ended.
 */
async function exportPages(id, make) {
  const { signal } = stop;
  const job = findJob(id);
  if (!job || job.documentId === null) return;
  const { documentId, pages } = job;
  /** @type {Awaited<ReturnType<typeof import('../features/reader/open-changed.js').openChanged>>} */
  let changed = null;
  try {
    const [{ getPdf }, { openChanged }] = await Promise.all([
      import('../services/pdf/engine.js'),
      import('../features/reader/open-changed.js'),
    ]);
    changed = await openChanged(documentId);
    signal.throwIfAborted();
    const pdf = changed?.pdf ?? getPdf(documentId);
    if (!pdf) throw new Error('The document is closed');
    let count = 0;
    let unread = 0;
    for (const [index, position] of pages.entries()) {
      const pictures = make(pdf, position, signal);
      for (;;) {
        /** @type {{ name: string, content: Uint8Array } | null} */
        let picture = null;
        try {
          const next = await pictures.next();
          picture = next.done ? null : next.value;
        } catch (error) {
          signal.throwIfAborted();
          unread += 1;
          void logProblem('export of a page', error);
        }
        signal.throwIfAborted();
        if (!picture) break;
        const { file } = await savePicture(documentId, picture.name, picture.content);
        count += 1;
        patch(id, { count, file });
      }
      patch(id, { read: index + 1, unread });
    }
    const state = count > 0 ? 'saved' : unread > 0 ? 'failed' : 'empty';
    patch(id, { state });
  } catch (error) {
    if (signal.aborted) return;
    patch(id, { state: 'failed', problem: codeOf(error) });
    void logProblem('export', error);
  } finally {
    changed?.close().catch((error) => logProblem('export', error));
  }
}

/**
 * Writes pages as images.
 *
 * @param {OpenDocument} document The document.
 * @param {object} wishes What the person chose.
 * @param {number[]} wishes.pages The pages, by their position.
 * @param {string} wishes.pattern The names, with `{page}`.
 * @param {string} wishes.folder Name of the folder that `partsFolder` gave.
 * @param {import('../services/export/page-pictures.js').Look} wishes.look How they look.
 * @returns {Promise<void>} Resolves when it is over.
 */
export async function exportImages(
  { id: documentId, name, pageCount },
  { pages, pattern, folder, look },
) {
  if (isExporting()) return;
  const id = begin({ kind: 'pages', name, documentId, pages, folder });
  await exportPages(id, async function* (pdf, position, signal) {
    const { drawPageFile } = await import('../services/export/page-pictures.js');
    const content = await drawPageFile(pdf, position, look, signal);
    yield { name: nameFor(pattern || stemOf(name), position, pageCount), content };
  });
}

/**
 * Writes the images that are inside a document.
 *
 * @param {OpenDocument} document The document.
 * @param {object} wishes What the person chose.
 * @param {number[]} wishes.pages The pages, by their position.
 * @param {string} wishes.start How the names begin.
 * @param {string} wishes.folder Name of the folder that `partsFolder` gave.
 * @param {boolean} wishes.hasSmall Whether very small ones are written too.
 * @returns {Promise<void>} Resolves when it is over.
 */
export async function exportPictures({ id: documentId, name }, { pages, start, folder, hasSmall }) {
  if (isExporting()) return;
  const id = begin({ kind: 'pictures', name, documentId, pages, folder });
  /** @type {Set<string>} */
  const known = new Set();
  await exportPages(id, async function* (pdf, position, signal) {
    const { findImages } = await import('../services/export/page-images.js');
    for await (const content of findImages(pdf, position, { hasSmall, known, signal })) {
      yield { name: `${start || stemOf(name)}-${writeNumber(known.size, 0)}`, content };
    }
  });
}

/**
 * Remembers the office file that the dialog shows, and closes the one before.
 *
 * @param {OfficeFile | null} file The file, or null for none.
 */
export function setOfficeFile(file) {
  const { officeFile } = get();
  if (officeFile && officeFile.id !== file?.id) {
    closeDocumentFile(officeFile.id).catch((error) => logProblem('close', error));
  }
  set({ officeFile: file });
}

/**
 * Asks where to save and converts the chosen office file. When the person cancels there, the dialog
 * with the file comes back.
 *
 * @returns {Promise<void>} Resolves when it is over.
 */
export async function exportOffice() {
  const file = get().officeFile;
  if (!file || isExporting()) return;
  const id = begin({ kind: 'office', name: file.name, documentId: null, pages: [], folder: '' });
  const { signal } = stop;
  try {
    const opened = await convertOffice(file.id, `${stemOf(file.name)}.pdf`);
    const document = opened.documents[0];
    if (document) {
      // It can be finished in the moment when the person stops it; the file is there then.
      const { id: number, name } = document;
      patch(id, { state: 'saved', opened: { id: number, name }, file: opened.file });
      setOfficeFile(null);
      if (get().shownId === id) {
        closeExport();
        addDocuments(opened);
      } else {
        // The person is doing something else; the message offers to go there.
        const { tab, workspace, isForms } = useWindowStore.getState();
        const { activeId } = useDocumentsStore.getState();
        addDocuments(opened);
        useWindowStore.setState({ tab, workspace, isForms });
        useDocumentsStore.setState({ activeId: activeId ?? document.id });
      }
    } else if (signal.aborted) {
      setOfficeFile(null);
    } else {
      set(({ jobs, shownId }) => ({
        jobs: jobs.filter((job) => job.id !== id),
        shownId: shownId === id ? null : shownId,
      }));
      showDialog('officeToPdf');
    }
  } catch (error) {
    if (signal.aborted) {
      setOfficeFile(null);
      return;
    }
    patch(id, { state: 'failed', problem: codeOf(error) });
    void logProblem('conversion', error);
  }
}

/**
 * Stops an export. Files that are finished stay.
 *
 * @param {number} id The export.
 */
export function stopExport(id) {
  const job = findJob(id);
  if (!job || !isRunning(job)) return;
  stop.abort();
  if (job.kind === 'office') stopOffice().catch((error) => logProblem('conversion', error));
  patch(id, { state: 'cancelled' });
}

/** Closes the dialog of an export. When it still runs, it goes on in the background. */
export function closeExport() {
  set({ shownId: null });
  showDialog(null);
}

/** Closes the message about an export that ended in the background. */
export function closeExportNote() {
  set({ noteId: null });
}

/** Takes exports that are over from the list. */
export function clearExports() {
  set(({ jobs }) => ({ jobs: jobs.filter(isRunning), noteId: null }));
}
