/**
 * @file What the person changed in the open documents. The file is never touched before saving: the
 * changes are a list, undo goes back in it, and saving always starts from the file as it was opened.
 */
import { create } from 'zustand';
import { logProblem } from '../services/native/log.js';
import { readMarks, saveDocument } from '../services/native/marks.js';
import { addPicture } from '../services/native/pictures.js';
import { isSame, toFilled } from '../services/forms/fields.js';
import { complete, isObject } from '../services/marks/geometry.js';
import { forgetPictures, readPicture, showPicture } from '../services/marks/pictures.js';
import { flatten, isInFile, isOwn, newId, replay } from '../services/marks/replay.js';
import { partsOn } from '../services/stamps/layout.js';
import { readStamp, STAMP_KINDS, writeStamp } from '../services/stamps/settings.js';
import { arrangeDocument, renameDocument, useDocumentsStore } from './documents-store.js';
import { loadEngine, passwordOf } from './loading.js';
import { rememberDocument } from './recent-store.js';
import { closeSources } from './sources-store.js';

/**
 * @typedef {import('../services/native/marks.js').Mark} Mark
 * @typedef {import('../services/native/marks.js').Operation} Operation
 * @typedef {import('../services/native/marks.js').Added} Added
 * @typedef {import('../services/native/marks.js').Source} Source
 * @typedef {import('../services/stamps/settings.js').StampKind} StampKind
 * @typedef {import('../services/native/call.js').ErrorCode} ErrorCode
 *
 * @typedef {object} Edits
 * @property {'reading' | 'ready' | 'failed'} state Whether the marks of the file are known.
 * @property {ErrorCode | null} problem Why they are not, or why the last saving failed.
 * @property {{ isCopy: boolean, space: [free: number, needed: number] | null } | null} notSaved What
 *   the last saving was that failed, with the bytes on the disk when it was full.
 * @property {boolean} isSigned Whether the file has a digital signature, which any change breaks.
 * @property {Mark[]} fileMarks The marks of the file as it was opened.
 * @property {Operation[]} operations All changes, also those that were undone.
 * @property {number} cursor How many of them are in use.
 * @property {Operation | null} saved The last change that is in the file on the disk.
 * @property {boolean} mayReplace Whether the person agreed to change the file itself, or it is a
 *   copy that they made here.
 * @property {boolean} isSaving Whether it is being written now.
 * @property {string[]} pictures Names of the pictures that were added.
 * @property {number[]} files Other files that pages were taken from. They stay open with the document.
 * @property {import('../services/stamps/settings.js').Stamps} fileStamps The header, page numbers and
 *   watermark of the file as it was opened.
 * @property {Partial<Record<StampKind, string>>} stampLayers The layers that hide them.
 * @property {ReadonlyMap<number, Mark['rect']>} wider The whole space of pages of the file of which
 *   only a part is shown.
 * @property {ReadonlyMap<string, string>} labels Words for fields of forms, by the names of the objects
 *   of their places.
 * @property {Added[]} added Every page that was ever added, also those that were removed again, because
 *   their numbers last.
 * @property {import('../services/marks/replay.js').Marks} now The marks as they are now.
 */

/** @type {Edits} */
const FIRST_EDITS = {
  state: 'reading',
  problem: null,
  notSaved: null,
  isSigned: false,
  fileMarks: [],
  operations: [],
  cursor: 0,
  saved: null,
  mayReplace: false,
  isSaving: false,
  pictures: [],
  files: [],
  fileStamps: {},
  stampLayers: {},
  wider: new Map(),
  labels: new Map(),
  added: [],
  now: replay([], []),
};

export const useEditsStore = create(() => /** @type {Record<number, Edits>} */ ({}));

const { setState: set, getState: get } = useEditsStore;

// A closed document takes its changes with it.
useDocumentsStore.subscribe(({ documents }) => {
  const open = new Set(documents.map(({ id }) => id));
  const entries = Object.entries(get());
  const left = entries.filter(([id]) => open.has(Number(id)));
  if (left.length === entries.length) return;
  for (const [id, { pictures, files }] of entries) {
    if (open.has(Number(id))) continue;
    forgetPictures(pictures);
    closeSources(files);
  }
  set(Object.fromEntries(left), true);
});

/**
 * Changes what is known about a document. Does nothing when it was closed meanwhile.
 *
 * @param {number} id The document.
 * @param {Partial<Edits>} change What is different.
 */
function patch(id, change) {
  set((state) => (state[id] ? { [id]: { ...state[id], ...change } } : {}));
}

/** Documents whose marks are being read. @type {Map<number, Promise<void>>} */
const starting = new Map();

/**
 * Reads the marks of a document, the first time that they are needed. After a failure it tries again.
 *
 * @param {number} id The document.
 * @returns {Promise<void>} Resolves when they are known or cannot be read.
 */
export function startEdits(id) {
  const known = get()[id];
  if (known?.state === 'ready') return Promise.resolve();
  const running = starting.get(id);
  if (running) return running;
  const start = read(id).finally(() => starting.delete(id));
  starting.set(id, start);
  return start;
}

/**
 * Reads the marks of a document.
 *
 * @param {number} id The document.
 */
async function read(id) {
  set({ [id]: FIRST_EDITS });
  try {
    const { marks: found, isSigned, stamps, wider, labels } = await readMarks(id, passwordOf(id));
    // The file does not say where the lines of a text box end.
    const marks = found.map((mark) => (isOwn(mark) ? complete(mark) : mark));
    // One that cannot be read stays in the file and is not offered for changing.
    const known = stamps.flatMap(({ kind, settings, layer }) => {
      const stamp = readStamp(kind, settings);
      return stamp ? [{ kind, stamp, layer }] : [];
    });
    const fileStamps = Object.fromEntries(known.map(({ kind, stamp }) => [kind, stamp]));
    patch(id, {
      state: 'ready',
      fileMarks: marks,
      isSigned,
      fileStamps,
      stampLayers: Object.fromEntries(known.map(({ kind, layer }) => [kind, layer ?? undefined])),
      wider: new Map(wider.map(({ page, rect }) => [page, rect])),
      labels: new Map(labels.map(({ object, text }) => [object, text])),
      now: replay(marks, [], fileStamps),
    });
  } catch (error) {
    patch(id, { state: 'failed', problem: codeOf(error) });
    await logProblem('marks', error);
  }
}

/**
 * Finds a mark as it is now.
 *
 * @param {number} id The document.
 * @param {string} markId The mark.
 * @returns {Mark | null} The mark, or null when it is gone.
 */
export function markOf(id, markId) {
  return get()[id]?.now.marks.find((mark) => mark.id === markId) ?? null;
}

/**
 * Finds the code of an error.
 *
 * @param {unknown} error What was thrown.
 * @returns {ErrorCode} The code.
 */
function codeOf(error) {
  return /** @type {{ code?: ErrorCode }} */ (error).code ?? 'INTERNAL';
}

/**
 * Uses the first changes of the list.
 *
 * @param {number} id The document.
 * @param {Operation[]} operations The list.
 * @param {number} cursor How many.
 * @param {number} [show] Lasting number of a page to go to, when the pages change.
 */
function apply(id, operations, cursor, show) {
  const edits = get()[id];
  if (!edits) return;
  const now = replay(edits.fileMarks, operations.slice(0, cursor), edits.fileStamps);
  patch(id, { operations, cursor, now });
  if (now.order !== edits.now.order) void arrangeDocument(id, pagesOf(id), show);
}

/**
 * Changes a document. What was undone before cannot be done again then.
 *
 * @param {number} id The document.
 * @param {...Operation} changes The changes; undo takes them back one by one.
 */
export function edit(id, ...changes) {
  const edits = get()[id];
  if (edits?.state !== 'ready') return;
  const operations = [...edits.operations.slice(0, edits.cursor), ...changes];
  const pages = flatten(changes).findLast((change) => change.type === 'pages');
  apply(id, operations, operations.length, pages?.show);
}

/**
 * Keeps pages with a document, so that its order can use them.
 *
 * @param {number} id The document.
 * @param {(Exclude<Added, { type: 'page' }> | { type: 'page', source: number, page: number })[]} pages
 *   Empty pages, copies of pages, or pages of files that are open as sources.
 * @returns {number[]} Their lasting numbers.
 */
export function keepPages(id, pages) {
  const edits = get()[id];
  const document = useDocumentsStore.getState().documents.find((item) => item.id === id);
  if (!edits || !document) return [];
  const files = [...edits.files];
  const added = pages.map((page) => {
    if (page.type !== 'page') return page;
    if (!files.includes(page.source)) files.push(page.source);
    return { type: page.type, file: files.indexOf(page.source), page: page.page };
  });
  patch(id, { files, added: [...edits.added, ...added] });
  return added.map((_, index) => document.filePages + edits.added.length + index + 1);
}

/**
 * Keeps a picture with a document, so that objects can show it.
 *
 * @param {number} id The document.
 * @param {Uint8Array<ArrayBuffer>} file The file of the picture.
 * @returns {Promise<{ image: string, width: number, height: number } | null>} Its name and size in
 *   pixels, or null when it cannot be read as a picture.
 * @throws {import('../services/native/call.js').NativeError} When there is no space for it.
 */
export async function keepPicture(id, file) {
  const read = await readPicture(file);
  if (!read) return null;
  const image = newId();
  await addPicture(id, image, read.picture);
  const { pictures } = get()[id] ?? {};
  // Closed meanwhile.
  if (!pictures) return null;
  showPicture(image, read.look);
  patch(id, { pictures: [...pictures, image] });
  return { image, width: read.picture.width, height: read.picture.height };
}

/**
 * Puts changes from before a crash into a document that was just opened again as it was then.
 *
 * @param {number} id The document. Its marks must be known.
 * @param {Pick<Edits, 'operations' | 'cursor' | 'saved' | 'mayReplace' | 'added' | 'pictures' | 'files'>}
 *   work The changes.
 */
export function restoreEdits(id, work) {
  patch(id, work);
  apply(id, work.operations, work.cursor);
}

/**
 * Takes all changes back that are not in the file. They can still be done again.
 *
 * @param {number} id The document.
 */
export function dropChanges(id) {
  const edits = get()[id];
  if (!edits) return;
  apply(id, edits.operations, edits.saved ? edits.operations.indexOf(edits.saved) + 1 : 0);
}

/** Changes of one mark that follow within this many milliseconds are one step for undo. */
const ONE_STEP = 800;

/**
 * Changes how a mark looks. Quick changes after each other, as with the arrow keys, become one.
 *
 * @param {number} id The document.
 * @param {Mark} mark The mark as it is afterwards.
 */
export function changeMark(id, mark) {
  const edits = get()[id];
  if (edits?.state !== 'ready') return;
  const change = { type: /** @type {const} */ ('change'), mark, at: new Date().toISOString() };
  const last = edits.operations[edits.cursor - 1];
  const isSameStep =
    last?.type === 'change' &&
    last.mark.id === mark.id &&
    last !== edits.saved &&
    Date.now() - Date.parse(last.at) < ONE_STEP;
  const operations = edits.operations.slice(0, edits.cursor - (isSameStep ? 1 : 0));
  apply(id, [...operations, change], operations.length + 1);
}

/**
 * Changes what a field of a form holds. Typing without a long pause becomes one step for undo.
 *
 * @param {number} id The document.
 * @param {string} key The field.
 * @param {readonly string[]} value What it holds then.
 */
export function fillField(id, key, value) {
  const edits = get()[id];
  if (edits?.state !== 'ready') return;
  const change = { type: /** @type {const} */ ('field'), key, value, at: new Date().toISOString() };
  const last = edits.operations[edits.cursor - 1];
  const isSameStep =
    last?.type === 'field' &&
    last.key === key &&
    last !== edits.saved &&
    Date.now() - Date.parse(last.at) < ONE_STEP;
  const operations = edits.operations.slice(0, edits.cursor - (isSameStep ? 1 : 0));
  apply(id, [...operations, change], operations.length + 1);
}

/**
 * Tells how far the changes can go back or forward.
 *
 * @param {number | undefined} id The document.
 * @param {1 | -1} step 1 for redo, -1 for undo.
 * @returns {boolean} True when there is something to do.
 */
export function canStep(id, step) {
  const edits = id === undefined ? undefined : get()[id];
  if (!edits) return false;
  return step < 0 ? edits.cursor > 0 : edits.cursor < edits.operations.length;
}

/**
 * Undoes the last change or does it again.
 *
 * @param {number} id The document.
 * @param {1 | -1} step 1 for redo, -1 for undo.
 */
export function step(id, step) {
  const edits = get()[id];
  if (edits && canStep(id, step)) apply(id, edits.operations, edits.cursor + step);
}

/**
 * Finds where a page is now.
 *
 * @param {number} id The document.
 * @param {number} page Its lasting number.
 * @returns {number} The position, from 1.
 */
export function usePosition(id, page) {
  return useEditsStore((state) => {
    const order = state[id]?.now.order;
    return order ? order.findIndex((placed) => placed.page === page) + 1 : page;
  });
}

/**
 * Tells if a document has changes that are not in its file.
 *
 * @param {number} id The document.
 * @returns {boolean} True when closing would lose something.
 */
export function hasChanges(id) {
  const edits = get()[id];
  return edits !== undefined && (edits.operations[edits.cursor - 1] ?? null) !== edits.saved;
}

/**
 * Gives the pages of a document for the native side and for showing them.
 *
 * @param {number} id The document.
 * @returns {Pick<import('../services/native/marks.js').Source['changes'], 'order' | 'added' | 'files'>}
 *   Nothing when they are those of the file.
 */
export function pagesOf(id) {
  const { now, added, files } = get()[id] ?? FIRST_EDITS;
  if (!now.order) return { order: null, added: [], files: [] };
  const inputs = files.map((file) => ({ document: file, password: passwordOf(file) }));
  return { order: now.order, added, files: inputs };
}

/**
 * Lists the headers, page numbers and watermarks that are not in the file like this, with everything
 * that they draw.
 *
 * @param {number} id The document.
 * @param {ReturnType<typeof pagesOf>} pages Its pages.
 * @returns {Promise<Source['changes']['stamps']>} One for each kind that is different.
 */
async function stampsOf(id, pages) {
  const { fileStamps, now } = get()[id] ?? FIRST_EDITS;
  const kinds = STAMP_KINDS.filter((kind) => !isInFile(kind, now, fileStamps));
  if (kinds.every((kind) => !now.stamps[kind])) {
    return kinds.map((kind) => ({ kind, settings: null, parts: [] }));
  }
  const [{ withPages }, { readSpaces }] = await Promise.all([
    loadEngine(),
    import('../services/pdf/spaces.js'),
  ]);
  // Not as they are on the screen, where a tool can show them in another way for a moment.
  const pdf = withPages(id, pages);
  const spaces = pdf ? await readSpaces(pdf) : [];
  const positions = new Map(spaces.map(({ page, position }) => [page, position]));
  return kinds.map((kind) => {
    const stamp = now.stamps[kind];
    if (!stamp) return { kind, settings: null, parts: [] };
    const parts = spaces.flatMap((space) => partsOn(stamp, space, spaces.length));
    return { kind, settings: writeStamp(stamp, positions), parts };
  });
}

/**
 * Lists the fields of the form that do not hold what they hold in the file.
 *
 * @param {number} id The document.
 * @returns {Promise<Source['changes']['fields']>} The fields.
 */
async function fieldsOf(id) {
  const { fields } = get()[id]?.now ?? FIRST_EDITS.now;
  if (fields.size === 0) return [];
  const [{ getPdf }, { readFields }] = await Promise.all([
    loadEngine(),
    import('../services/pdf/forms.js'),
  ]);
  const pdf = getPdf(id);
  const known = pdf ? await readFields(pdf) : [];
  return known.flatMap((field) => {
    const value = fields.get(field.key);
    return value && !isSame(value, field.value) ? [toFilled(field, value)] : [];
  });
}

/**
 * Gives what the native side needs to make a changed version.
 *
 * @param {number} id The document.
 * @returns {Promise<Source>} The document and its changes as they are at the time of the call.
 */
export async function sourceOf(id) {
  const { operations, cursor, now } = get()[id] ?? FIRST_EDITS;
  /** @type {Set<string>} */
  const objects = new Set();
  const forMarks = flatten(operations.slice(0, cursor)).filter((operation) => {
    if (operation.type === 'pages' || operation.type === 'stamp' || operation.type === 'field')
      return false;
    if (operation.type === 'add' && isObject(operation.mark)) objects.add(operation.mark.id);
    return !objects.has('mark' in operation ? operation.mark.id : operation.id);
  });
  const pages = pagesOf(id);
  const [fields, stamps] = await Promise.all([fieldsOf(id), stampsOf(id, pages)]);
  // Objects are not in the file as it was opened, so only how they are at the end counts.
  const changes = {
    operations: forMarks,
    objects: now.marks.filter(isObject),
    ...pages,
    stamps,
    fields,
  };
  return { id, password: passwordOf(id), changes };
}

/**
 * Writes a document. The person can go on working meanwhile.
 *
 * @param {number} id The document.
 * @param {boolean} isCopy Asks where to save. The tab shows the copy then, and the file it had before
 *   stays as it is.
 * @param {boolean} [isAgain] Uses the place where the last saving failed, without asking.
 * @returns {Promise<boolean>} False when the person cancelled or it failed; the window says why.
 */
export async function writeDocument(id, isCopy, isAgain = false) {
  const edits = get()[id];
  if (!edits || edits.isSaving) return false;
  const last = edits.operations[edits.cursor - 1] ?? null;
  patch(id, { isSaving: true, problem: null, notSaved: null });
  try {
    const source = await sourceOf(id);
    const document = await saveDocument(source, isCopy, isAgain);
    if (document) {
      renameDocument(id, document);
      patch(id, { saved: last, mayReplace: true });
      const about = useDocumentsStore.getState().documents.find((item) => item.id === id);
      if (isCopy && about) void rememberDocument(about);
    }
    return document !== null;
  } catch (error) {
    const { space = null } =
      /** @type {Partial<import('../services/native/call.js').NativeError>} */ (error);
    patch(id, { problem: codeOf(error), notSaved: { isCopy, space } });
    await logProblem('save', error);
    return false;
  } finally {
    patch(id, { isSaving: false });
  }
}

/**
 * Hides the message that saving failed.
 *
 * @param {number} id The document.
 */
export function closeSaveProblem(id) {
  patch(id, { problem: null, notSaved: null });
}
