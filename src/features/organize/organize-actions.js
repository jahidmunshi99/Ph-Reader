/**
 * @file What the tools of Organize do: move, turn, add, duplicate, replace, extract and remove pages. They work on
 * the chosen pages, or on the page on the screen when none is chosen. The file changes only when it is
 * saved.
 */
import { collectPages } from '../../services/native/new-files.js';
import { logProblem } from '../../services/native/log.js';
import { newId } from '../../services/marks/replay.js';
import { exchangePages, placePages, shiftPages, turnPages } from '../../services/pdf/page-order.js';
import { writePageRanges } from '../../services/pdf/page-ranges.js';
import { addDocuments, useDocumentsStore } from '../../stores/documents-store.js';
import { edit, keepPages, sourceOf, startEdits, useEditsStore } from '../../stores/edits-store.js';
import { loadEngine } from '../../stores/loading.js';
import { choosePages, useOrganizeStore } from '../../stores/organize-store.js';
import { closeSources, openSources } from '../../stores/sources-store.js';
import { openWorkspace, showDialog } from '../../stores/window-store.js';
import { shownDocument } from '../reader/reader-actions.js';

/**
 * @typedef {import('../../stores/documents-store.js').OpenDocument} OpenDocument
 * @typedef {import('../../services/pdf/page-order.js').Order} Order
 */

/** Orders of pages that were not changed, by their number. @type {Map<number, Order>} */
const firstOrders = new Map();

/**
 * Gives the pages of a document as they are now.
 *
 * @param {OpenDocument} document The document.
 * @param {ReturnType<typeof useEditsStore.getState>} [edits] The changes.
 * @returns {Order} The pages in their order.
 */
export function orderOf({ id, filePages }, edits = useEditsStore.getState()) {
  const changed = edits[id]?.now.order;
  if (changed) return changed;
  const known = firstOrders.get(filePages);
  if (known) return known;
  const order = Array.from({ length: filePages }, (_, index) => ({ page: index + 1, turns: 0 }));
  firstOrders.set(filePages, order);
  return order;
}

/**
 * Finds the pages that a tool would work on.
 *
 * @param {OpenDocument} document The document.
 * @param {Order} [order] Its pages.
 * @param {number[]} [chosen] The chosen pages, also those that are gone meanwhile.
 * @returns {{ pages: number[], positions: number[], isChosen: boolean }} Their lasting numbers and
 *   where they are, from the first; `isChosen` is false when it is the page on the screen.
 */
export function pagesInUse(
  document,
  order = orderOf(document),
  chosen = useOrganizeStore.getState().chosen[document.id]?.pages ?? [],
) {
  const wanted = new Set(chosen);
  const positions = order.flatMap(({ page }, index) => (wanted.has(page) ? [index + 1] : []));
  const isChosen = positions.length > 0;
  if (!isChosen) positions.push(Math.min(Math.max(1, document.view.page), order.length));
  const pages = positions.flatMap((position) => order[position - 1]?.page ?? []);
  return { pages, positions, isChosen };
}

/**
 * Does something with the pages of the document on the screen, as soon as it can be changed.
 *
 * @param {(document: OpenDocument, order: Order, inUse: ReturnType<typeof pagesInUse>) => unknown}
 *   action What to do.
 * @returns {Promise<void>} Resolves when it is done, or when it failed and the window says why.
 */
export async function withPages(action) {
  const asked = shownDocument();
  if (!asked) return;
  openWorkspace('organize');
  await startEdits(asked.id);
  const document = shownDocument();
  if (document?.id !== asked.id) return;
  if (useEditsStore.getState()[document.id]?.state !== 'ready') return;
  try {
    await action(document, orderOf(document), pagesInUse(document));
  } catch (error) {
    fail(error);
  }
}

/**
 * Shows why a tool failed.
 *
 * @param {unknown} error What was thrown.
 */
export function fail(error) {
  const { code } = /** @type {import('../../services/native/call.js').NativeError} */ (error);
  useOrganizeStore.setState({ problem: code ?? 'INTERNAL' });
  void logProblem('organize', error);
}

/**
 * Changes the pages of a document.
 *
 * @param {number} id The document.
 * @param {Order} order The new order.
 * @param {number | undefined} show Lasting number of the page to go to.
 * @param {string} key Key of what screen readers say about it, in `organize.said`.
 * @param {Record<string, unknown>} values Its values.
 * @param {boolean} [isShown] Whether everybody sees it, and not only hears it.
 */
export function setOrder(id, order, show, key, values, isShown = false) {
  edit(id, { type: 'pages', order, show });
  announce(id, key, values, isShown);
}

/**
 * Says what was done.
 *
 * @param {number} id The document.
 * @param {string} key Key of the words, in `organize.said`.
 * @param {Record<string, unknown>} values Its values.
 * @param {boolean} isShown Whether everybody sees it over the pages, and not only hears it.
 */
export function announce(id, key, values, isShown) {
  const now = isShown ? useEditsStore.getState()[id]?.now : undefined;
  useOrganizeStore.setState({ problem: null, said: { key, values, now } });
}

/**
 * Moves the pages by one place.
 *
 * @param {1 | -1} step 1 for down, -1 for up.
 * @returns {Promise<void>} Resolves when it is done.
 */
export function movePages(step) {
  return withPages((document, order, { pages }) =>
    finishMove(document, order, pages, shiftPages(order, pages, step)),
  );
}

/**
 * Moves the chosen pages together to another place.
 *
 * @param {number} index Before which place, from 0.
 * @returns {Promise<void>} Resolves when it is done.
 */
export function dropPages(index) {
  return withPages((document, order, { pages }) =>
    finishMove(document, order, pages, placePages(order, pages, index)),
  );
}

/**
 * Uses the order after a move.
 *
 * @param {OpenDocument} document The document.
 * @param {Order} before The order before.
 * @param {number[]} pages The pages that moved.
 * @param {Order} after The new order.
 */
function finishMove(document, before, pages, after) {
  if (after === before) return;
  const { positions } = pagesInUse(document, after, pages);
  setOrder(document.id, after, pages[0], 'moved', { pages: writePageRanges(positions) });
}

/**
 * Turns the pages by a quarter. The turn becomes a part of the file, unlike turning the view.
 *
 * @param {1 | -1} step 1 for right, -1 for left.
 * @returns {Promise<void>} Resolves when it is done.
 */
export function rotatePages(step) {
  return withPages(({ id }, order, { pages, positions }) =>
    setOrder(id, turnPages(order, pages, step), undefined, step > 0 ? 'right' : 'left', {
      pages: writePageRanges(positions),
    }),
  );
}

/**
 * Removes the pages. At least one page always stays.
 *
 * @returns {Promise<void>} Resolves when it is done.
 */
export function deletePages() {
  return withPages(({ id }, order, { pages, positions }) => {
    const after = exchangePages(order, pages, 0, []);
    if (after.length === 0) return;
    // The next page takes the place, or the last one.
    const next = after[Math.min((positions[0] ?? 1) - 1, after.length - 1)]?.page ?? null;
    choosePages(id, { pages: next ? [next] : [], anchor: next, active: next });
    setOrder(id, after, next ?? undefined, 'removed', { count: pages.length });
  });
}

/**
 * Adds an empty page after the chosen ones. It has the size of the page before it.
 *
 * @returns {Promise<void>} Resolves when it is done.
 */
export function insertBlank() {
  return withPages(async ({ id }, order, { positions }) => {
    const last = positions.at(-1) ?? 1;
    const { getPdf } = await loadEngine();
    const before = await getPdf(id)?.getPage(last);
    if (!before) return;
    const { width, height } = before.getViewport({ scale: 1 });
    addPages(id, order, [], last, keepPages(id, [{ type: 'blank', width, height }]));
  });
}

/**
 * Copies the pages. The copies come after the last of them, with everything that is on them now.
 *
 * @returns {Promise<void>} Resolves when it is done.
 */
export function duplicatePages() {
  return withPages((document, order, { pages, positions }) => {
    const { id, filePages } = document;
    const edits = useEditsStore.getState()[id];
    if (!edits) return;
    const { marks, drawn, replaced } = edits.now;
    // A copy of a page that was added is the same page added once more.
    const sources = pages.map((page) => {
      const known = edits.added[page - filePages - 1];
      if (known?.type === 'page') {
        return { ...known, source: edits.files[known.file] ?? 0 };
      }
      const without = replaced.flatMap((mark) => (mark.page === page ? [mark.id] : []));
      return known ?? { type: /** @type {const} */ ('copy'), page, without };
    });
    const added = keepPages(id, sources);
    const [first] = added;
    if (first === undefined) return;
    // What is not in the file yet is copied here, and the rest with the page.
    const copies = marks
      .filter((mark) => pages.includes(mark.page) && drawn.has(mark.id))
      .map((mark) => {
        const page = added[pages.indexOf(mark.page)] ?? first;
        const copy = { ...mark, id: newId(), object: null, page, replies: [], isResolved: false };
        return { type: /** @type {const} */ ('add'), mark: copy };
      });
    const last = positions.at(-1) ?? order.length;
    const placed = pages.map((page, index) => ({
      ...(order.find((item) => item.page === page) ?? { turns: 0 }),
      page: added[index] ?? first,
    }));
    const after = [...order.slice(0, last), ...placed, ...order.slice(last)];
    choosePages(id, { pages: added, anchor: first, active: first });
    edit(id, {
      type: 'group',
      operations: [{ type: 'pages', order: after, show: first }, ...copies],
    });
    const values = {
      count: pages.length,
      pages: writePageRanges(positions),
      copies: writePageRanges(added.map((_, index) => last + index + 1)),
    };
    announce(id, 'duplicated', values, true);
  });
}

/**
 * Puts new pages into a document and chooses them.
 *
 * @param {number} id The document.
 * @param {Order} order Its pages.
 * @param {number[]} removed Pages that go.
 * @param {number} index Where the new ones come, from 0.
 * @param {number[]} added Their lasting numbers.
 */
function addPages(id, order, removed, index, added) {
  const [first] = added;
  if (first === undefined) return;
  choosePages(id, { pages: added, anchor: first, active: first });
  const after = exchangePages(order, removed, index, added);
  setOrder(id, after, first, removed.length > 0 ? 'replaced' : 'added', { count: added.length });
}

/**
 * Lets the person choose a file, and then its pages.
 *
 * @param {'insert' | 'replace'} use What happens with them.
 * @returns {Promise<void>} Resolves when a dialog asks for the pages or nothing was chosen.
 */
export function askForSource(use) {
  return withPages(async () => {
    const { ids, failures } = await openSources(false);
    if (failures.length > 0) useDocumentsStore.setState({ failures });
    const [id] = ids;
    if (id === undefined) return;
    useOrganizeStore.setState({ source: { id, use } });
    showDialog('sourcePages');
  });
}

/** Closes the dialog that asks for the pages of a file, without using them. */
export function leaveSource() {
  const { source } = useOrganizeStore.getState();
  showDialog(null);
  useOrganizeStore.setState({ source: null });
  if (source) closeSources([source.id]);
}

/**
 * Puts the pages of the chosen file into the document.
 *
 * @param {number[]} pages Which pages of the file, from 1.
 * @param {'before' | 'after'} side On which side of the chosen pages they come when they are inserted.
 * @returns {Promise<void>} Resolves when it is done.
 */
export function takeSourcePages(pages, side) {
  const { source } = useOrganizeStore.getState();
  showDialog(null);
  useOrganizeStore.setState({ source: null });
  return withPages(({ id }, order, inUse) => {
    if (!source) return;
    const from = pages.map((page) => ({
      type: /** @type {const} */ ('page'),
      source: source.id,
      page,
    }));
    const added = keepPages(id, from);
    const { positions } = inUse;
    const before = (positions[0] ?? 1) - 1;
    if (source.use === 'replace') addPages(id, order, inUse.pages, before, added);
    else addPages(id, order, [], side === 'before' ? before : (positions.at(-1) ?? 0), added);
  });
}

/**
 * Saves the pages as a new file, which is opened. The document stays as it is.
 *
 * @returns {Promise<void>} Resolves when it is saved, or when the person cancelled.
 */
export function extractPages() {
  return withPages(async ({ id, name }, _, { positions }) => {
    if (useOrganizeStore.getState().isMaking) return;
    useOrganizeStore.setState({ isMaking: true, problem: null });
    // A name can only be so long.
    const short = writePageRanges(positions.slice(0, 20));
    try {
      const file = `${name.replace(/\.pdf$/i, '')} p. ${short}.pdf`;
      const sources = [{ source: await sourceOf(id), pages: positions, title: null }];
      addDocuments(await collectPages(sources, true, file));
    } finally {
      useOrganizeStore.setState({ isMaking: false });
    }
  });
}
