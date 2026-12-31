/**
 * @file What the redaction tools do: marks words, areas and the results of a search, and makes the new
 * file.
 */
import { addPicture } from '../../services/native/pictures.js';
import { redactDocument } from '../../services/native/redaction.js';
import { newId } from '../../services/marks/replay.js';
import { isOnPage } from '../../services/pdf/text-search.js';
import { rectAround } from '../../services/marks/geometry.js';
import { addDocuments, setTool } from '../../stores/documents-store.js';
import { sourceOf, startEdits, useEditsStore } from '../../stores/edits-store.js';
import { expectPassword, passwordOf } from '../../stores/loading.js';
import { addMarks, marksOf, useRedactStore } from '../../stores/redact-store.js';
import { askForSearch, useSearchStore } from '../../stores/search-store.js';
import { useSignaturesStore } from '../../stores/signatures-store.js';
import { openPanel, openWorkspace, showDialog } from '../../stores/window-store.js';
import { shownDocument } from '../reader/reader-actions.js';
import { chosenWords } from '../review/chosen-words.js';
import { drawnLayers } from '../review/review-actions.js';

/**
 * @typedef {import('../../stores/redact-store.js').RedactMark} RedactMark
 */

/**
 * Takes a tool, or puts it away when it is in use. Words that are chosen already are marked at once.
 *
 * @param {'text' | 'area'} tool The tool.
 */
export function startRedactTool(tool) {
  openWorkspace('protect');
  useSignaturesStore.setState({ isOpen: false });
  if (tool === 'text' && markWords()) return;
  const isOn = useRedactStore.getState().tool === tool;
  useRedactStore.setState({ tool: isOn ? null : tool, selectedId: null });
  // With the hand no words can be chosen.
  if (!isOn && tool === 'text') setTool('select');
  openPanel(null);
}

/**
 * Marks the words that the person has chosen on the pages.
 *
 * @returns {boolean} False when there are none.
 */
export function markWords() {
  const document = shownDocument();
  const found = chosenWords(drawnLayers());
  if (!document?.mayEdit || found.length === 0) return false;
  addMarks(
    document.id,
    found.map(({ page, quads, text }) => ({ page, rects: quads.map(rectAround), text })),
  );
  window.getSelection()?.removeAllRanges();
  return true;
}

/** Opens the search, whose results can be marked in Protect. */
export function searchToMark() {
  openWorkspace('protect');
  openPanel('search');
  askForSearch();
}

/**
 * Marks everything that the search has found on the pages of the document on the screen. Comments are
 * not on the pages; the window for redaction offers to remove all of them.
 *
 * @returns {Promise<void>} Resolves when it is marked. Shows the list of marks then.
 */
export async function markMatches() {
  const document = shownDocument();
  const matches = document && useSearchStore.getState().found[document.id]?.matches;
  if (!matches) return;
  const { getPdf, placesOfMatches } = await loadPdfParts();
  const pdf = getPdf(document.id);
  if (!pdf) return;
  useSignaturesStore.setState({ isOpen: false });
  addMarks(document.id, await placesOfMatches(pdf, matches.filter(isOnPage)));
  openPanel(null);
}

/**
 * Loads what needs PDF.js, which is not there before the first document is opened.
 *
 * @returns The functions.
 */
async function loadPdfParts() {
  const [{ getPdf }, parts, { openChanged }] = await Promise.all([
    import('../../services/pdf/engine.js'),
    import('../../services/pdf/redaction.js'),
    import('../reader/open-changed.js'),
  ]);
  return { ...parts, getPdf, openChanged };
}

/**
 * Lists the marks of a document that are on a page it still has, with their place among the pages.
 *
 * @param {number} id The document.
 * @returns {(RedactMark & { position: number })[]} The marks in the order of the pages.
 */
export function marksInPlace(id) {
  const order = useEditsStore.getState()[id]?.now.order;
  return marksOf(useRedactStore.getState(), id)
    .map((mark) => ({
      ...mark,
      position: order ? order.findIndex(({ page }) => page === mark.page) + 1 : mark.page,
    }))
    .filter(({ position }) => position > 0)
    .sort((a, b) => a.position - b.position || top(b) - top(a));
}

const top = (/** @type {RedactMark} */ { rects }) => rects[0]?.[3] ?? 0;

/**
 * Makes the new file. It is opened, and its report is shown.
 *
 * @param {number} id The document.
 * @param {string} name Suggested name of the new file.
 * @param {object} options
 * @param {number[]} options.flat Pages, by their position, that become pictures.
 * @param {boolean} options.isReportWanted Shows the report also when there is nothing to say.
 * @returns {Promise<number[]>} Pages that can only be cleaned as pictures. There is no new file then.
 * @throws {import('../../services/native/call.js').NativeError} When there is no new file.
 */
export async function redact(id, name, { flat, isReportWanted }) {
  await startEdits(id);
  const { also } = useRedactStore.getState();
  const marks = marksInPlace(id);
  const pictures = flat.length > 0 ? await drawPages(id, flat) : [];
  const { opened, removed, needsPictures } = await redactDocument(
    await sourceOf(id),
    {
      places: marks.flatMap(({ position, rects }) =>
        rects.map((rect) => ({ page: position, rect })),
      ),
      flat: pictures,
      removesComments: also.comments,
      removesMetadata: also.metadata,
      removesHidden: also.hidden,
    },
    name,
  );
  const made = opened.documents[0];
  if (!made || !removed) return needsPictures;
  const password = passwordOf(id);
  if (password !== null) expectPassword(made.id, password);
  const isSigned = Boolean(useEditsStore.getState()[id]?.isSigned);
  useRedactStore.setState({
    report: {
      id: made.id,
      name: made.name,
      marks,
      also,
      isSigned,
      isWanted: isReportWanted,
      removed,
    },
  });
  showDialog('redactReport');
  addDocuments(opened);
  return [];
}

/**
 * Draws pages with all changes and hands the pictures over.
 *
 * @param {number} id The document.
 * @param {number[]} positions The pages, from 1.
 * @returns {Promise<{ page: number, image: string }[]>} The pages with the names of their pictures.
 */
async function drawPages(id, positions) {
  const { getPdf, openChanged, drawWholePage } = await loadPdfParts();
  const changed = await openChanged(id);
  const pdf = changed?.pdf ?? getPdf(id);
  if (!pdf) throw new Error('The document is closed');
  try {
    const pictures = [];
    for (const page of positions) {
      const image = newId();
      await addPicture(id, image, await drawWholePage(pdf, page));
      pictures.push({ page, image });
    }
    return pictures;
  } finally {
    await changed?.close();
  }
}
