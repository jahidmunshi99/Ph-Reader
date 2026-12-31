/**
 * @file The adapter around PDF.js: opens documents and keeps them until they are closed. PDF.js only
 * displays here. It never runs scripts from a document and never saves one.
 */
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { readDocument } from '../native/documents.js';
import { arrange } from './arranged.js';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

/** Where `vite.config.js` puts the fonts, character maps and decoders of PDF.js. */
export const ASSETS = new URL('/pdfjs/', window.location.href).href;

/** Bytes that are read at once. Reading from the disk is fast; many small calls are not. */
const CHUNK = 512 * 1024;

/** Larger files are read only where they are shown, so that they do not fill the memory. */
const LARGE_FILE = 100 * 1024 * 1024;

/**
 * @typedef {import('pdfjs-dist').PDFDocumentProxy} Pdf
 * @typedef {import('../native/call.js').ErrorCode | 'NOT_A_PDF' | 'PDF_UNREADABLE'} OpenErrorCode
 * @typedef {(answer: string) => void} GivePassword
 */

/** A document that cannot be shown. */
export class PdfError extends Error {
  /**
   * @param {OpenErrorCode} code Chooses the text for the person.
   * @param {unknown} cause The original error.
   */
  constructor(code, cause) {
    super(code, { cause });
    this.name = 'PdfError';
    this.code = code;
  }
}

/**
 * The open documents. `base` is the document as it was opened, and `pdf` how it is shown.
 *
 * @type {Map<number, { task: import('pdfjs-dist').PDFDocumentLoadingTask, base: Pdf | null,
 *   pdf: Pdf | null }>}
 */
const openPdfs = new Map();

/** Gives PDF.js the parts of a file that it asks for. */
class FileTransport extends pdfjs.PDFDataRangeTransport {
  /**
   * @param {number} id The document.
   * @param {number} size Its size in bytes.
   * @param {(error: unknown) => void} onProblem Called when the file cannot be read.
   */
  constructor(id, size, onProblem) {
    super(size, null);
    this.id = id;
    this.onProblem = onProblem;
  }

  /**
   * @override
   * @param {number} begin First byte.
   * @param {number} end The byte after the last one.
   */
  requestDataRange(begin, end) {
    readDocument(this.id, begin, end).then(
      (bytes) => this.onDataRange(begin, bytes),
      (error) => {
        if (openPdfs.has(this.id)) this.onProblem(error);
      },
    );
  }
}

/**
 * Finds out what to tell the person about an error of PDF.js.
 *
 * @param {unknown} error What was thrown.
 * @returns {OpenErrorCode} The code.
 */
function codeOf(error) {
  const name = error instanceof Error ? error.name : '';
  return name === 'InvalidPDFException' ? 'NOT_A_PDF' : 'PDF_UNREADABLE';
}

/**
 * Gives the way in which every file is opened.
 *
 * @param {FileTransport} range Gives its parts.
 * @param {number} size Its size in bytes.
 * @returns {import('pdfjs-dist/types/src/display/api.js').DocumentInitParameters} The options.
 */
function optionsFor(range, size) {
  return {
    range,
    rangeChunkSize: CHUNK,
    disableStream: true,
    disableAutoFetch: size > LARGE_FILE,
    cMapUrl: `${ASSETS}cmaps/`,
    standardFontDataUrl: `${ASSETS}standard_fonts/`,
    wasmUrl: `${ASSETS}wasm/`,
    iccUrl: `${ASSETS}iccs/`,
    enableXfa: false,
    // The numbers of letters, to write others with the same font.
    fontExtraProperties: true,
    verbosity: pdfjs.VerbosityLevel.ERRORS,
  };
}

/**
 * Opens an earlier version of an open document. PDF programs add changes at the end of a file, so an
 * earlier version is its start.
 *
 * @param {number} id The document, which must stay open.
 * @param {number} end Where the version ends.
 * @param {string | null} password Its password.
 * @returns {{ ready: Promise<Pdf>, close: () => Promise<void> }} The version, which must be closed.
 */
export function openVersion(id, end, password) {
  /** @type {PromiseWithResolvers<never>} */
  const { promise: lost, reject } = Promise.withResolvers();
  const range = new FileTransport(id, end, reject);
  const task = pdfjs.getDocument({ ...optionsFor(range, end), password: password ?? undefined });
  return { ready: Promise.race([task.promise, lost]), close: () => task.destroy() };
}

/**
 * Opens a document.
 *
 * @param {{ id: number, size: number }} file The open file.
 * @param {object} on
 * @param {(give: GivePassword, isWrong: boolean) => void} on.password Called when a password is
 *   needed, and again when the given one was wrong.
 * @param {(error: PdfError) => void} on.lost Called when the file cannot be read any more, also long
 *   after opening.
 * @returns {Promise<Pdf>} The document. Never settles when it is closed before it is ready.
 * @throws {PdfError} When it is not a PDF or cannot be read.
 */
export function openPdf({ id, size }, on) {
  return new Promise((resolve, reject) => {
    if (size === 0) {
      reject(new PdfError('NOT_A_PDF', new Error('empty file')));
      return;
    }
    const range = new FileTransport(id, size, (error) => {
      const code = /** @type {{ code?: OpenErrorCode }} */ (error).code ?? 'FILE_UNREADABLE';
      on.lost(new PdfError(code, error));
    });
    const task = pdfjs.getDocument(optionsFor(range, size));
    openPdfs.set(id, { task, base: null, pdf: null });
    task.onPassword = (/** @type {GivePassword} */ give, /** @type {number} */ reason) =>
      on.password(give, reason === pdfjs.PasswordResponses.INCORRECT_PASSWORD);
    task.promise.then(
      (pdf) => {
        const entry = openPdfs.get(id);
        if (!entry) return;
        entry.base = pdf;
        entry.pdf = pdf;
        resolve(pdf);
      },
      (error) => {
        if (openPdfs.has(id)) reject(new PdfError(codeOf(error), error));
      },
    );
  });
}

/**
 * Finds what the author of a document allows.
 *
 * @param {Pdf} pdf The document.
 * @returns {Promise<{ mayComment: boolean, mayEdit: boolean, mayOrganize: boolean,
 *   mayExtract: boolean, mayFill: boolean }>} Comments, changes of what is on the pages, changes of
 *   their order, taking pages out, and filling in forms. Everything is allowed unless it is forbidden.
 */
export async function permissionsOf(pdf) {
  const allowed = await pdf.getPermissions();
  const may = (/** @type {number} */ flag) => !allowed || allowed.has(flag);
  const { MODIFY_ANNOTATIONS, MODIFY_CONTENTS, ASSEMBLE, COPY, FILL_INTERACTIVE_FORMS } =
    pdfjs.PermissionFlag;
  return {
    mayComment: may(MODIFY_ANNOTATIONS),
    mayEdit: may(MODIFY_CONTENTS),
    mayOrganize: may(MODIFY_CONTENTS) || may(ASSEMBLE),
    mayExtract: may(COPY),
    mayFill: may(MODIFY_ANNOTATIONS) || may(FILL_INTERACTIVE_FORMS),
  };
}

/**
 * Gives an open document.
 *
 * @param {number} id The document.
 * @returns {Pdf | null} The document, or null when it is not ready or closed.
 */
export function getPdf(id) {
  return openPdfs.get(id)?.pdf ?? null;
}

/** Empty pages by their size. They are used by every document. @type {Map<string, Promise<Pdf>>} */
const blanks = new Map();

/**
 * Opens an empty page.
 *
 * @param {number} width In points.
 * @param {number} height In points.
 * @returns {Promise<import('pdfjs-dist').PDFPageProxy>} The page.
 */
async function openBlank(width, height) {
  const size = `${width} ${height}`;
  let pdf = blanks.get(size);
  if (!pdf) {
    // PDF.js finds the objects of a file without a table by itself.
    const file =
      '%PDF-1.7\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n' +
      '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n' +
      `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${size}] >>\nendobj\n` +
      'trailer\n<< /Root 1 0 R >>\n';
    const data = new TextEncoder().encode(file);
    pdf = pdfjs.getDocument({ data, verbosity: pdfjs.VerbosityLevel.ERRORS }).promise;
    blanks.set(size, pdf);
  }
  return (await pdf).getPage(1);
}

/**
 * Gives a document with its pages in another order, without showing it.
 *
 * @param {number} id The document.
 * @param {Pick<import('../native/marks.js').Source['changes'], 'order' | 'added' | 'files'>} pages
 *   The order, or null for the pages as they were opened. The other files must be open.
 * @returns {Pdf | null} The document, or null when it was closed.
 */
export function withPages(id, { order, added, files }) {
  const base = openPdfs.get(id)?.base;
  if (!base || !order) return base ?? null;
  return arrange(base, order, async (index) => {
    const about = added[index];
    if (about?.type === 'copy') {
      return { page: await base.getPage(about.page), isForeign: false };
    }
    if (about?.type === 'blank') {
      return { page: await openBlank(about.width, about.height), isForeign: true };
    }
    const from = about && getPdf(files[about.file]?.document ?? 0);
    if (!from) throw new Error('the file of the page is closed');
    return { page: await from.getPage(about.page), isForeign: true };
  });
}

/**
 * Shows the pages of a document in another order. {@link getPdf} gives another document then.
 *
 * @param {number} id The document.
 * @param {Parameters<typeof withPages>[1]} pages The order, as in {@link withPages}.
 * @returns {{ before: Pdf, after: Pdf } | null} How it was and is shown, or null when it was closed.
 */
export function arrangePdf(id, pages) {
  const entry = openPdfs.get(id);
  const after = withPages(id, pages);
  if (!entry?.pdf || !after) return null;
  const before = entry.pdf;
  entry.pdf = after;
  return { before, after };
}

/**
 * Closes a document and frees its memory and its worker.
 *
 * @param {number} id The document.
 * @returns {Promise<void>} Resolves when it is closed.
 */
export async function closePdf(id) {
  const entry = openPdfs.get(id);
  openPdfs.delete(id);
  await entry?.task.destroy();
}
