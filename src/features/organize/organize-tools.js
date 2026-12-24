/**
 * @file The tools of Organize that have the bar for themselves: crop, header and footer, page numbers
 * and watermark. They show what will happen on the pages, and change the document only when the person
 * agrees.
 */
import { pickPicture } from '../../services/native/pictures.js';
import {
  boxOf,
  findContent,
  isSameBox,
  marginsOf,
  NO_MARGINS,
} from '../../services/pdf/cropping.js';
import { writePageRanges } from '../../services/pdf/page-ranges.js';
import { readSpaces } from '../../services/pdf/spaces.js';
import { firstStamp } from '../../services/stamps/settings.js';
import { arrangeDocument, changeView, useDocumentsStore } from '../../stores/documents-store.js';
import { edit, keepPicture, pagesOf, useEditsStore } from '../../stores/edits-store.js';
import { loadEngine } from '../../stores/loading.js';
import { changeDraft, changeTool, useOrganizeStore } from '../../stores/organize-store.js';
import { useWindowStore } from '../../stores/window-store.js';
import { shownDocument, withViewer } from '../reader/reader-actions.js';
import { announce, fail, orderOf, setOrder, withPages } from './organize-actions.js';

/**
 * @typedef {import('../../stores/organize-store.js').CropTool} CropTool
 * @typedef {import('../../stores/organize-store.js').StampTool} StampTool
 * @typedef {import('../../stores/documents-store.js').OpenDocument} OpenDocument
 * @typedef {import('../../services/stamps/settings.js').Stamp} Stamp
 * @typedef {import('../../services/stamps/settings.js').StampKind} StampKind
 */

const find = (/** @type {number} */ id) =>
  useDocumentsStore.getState().documents.find((document) => document.id === id);

/**
 * Finds the pages that the tool in use will work on.
 *
 * @param {CropTool | StampTool} tool The tool.
 * @param {import('../../services/pdf/page-order.js').Order} order All pages.
 * @param {number[]} [chosen] The chosen pages, also those that are gone meanwhile.
 * @returns {number[] | null} Their lasting numbers in the order of the document, or null for all.
 */
export function pagesOfTool(
  tool,
  order,
  chosen = useOrganizeStore.getState().chosen[tool.id]?.pages ?? [],
) {
  if (tool.scope === 'all') return null;
  if (tool.scope === 'same' && tool.kind === 'stamp') return tool.draft.pages;
  const pages = order.flatMap(({ page }) => (chosen.includes(page) ? [page] : []));
  return pages.length > 0 ? pages : [tool.page];
}

/**
 * Shows whole pages while a tool is used, because it works on their edges too.
 *
 * @param {OpenDocument} document The document.
 * @param {number} [position] The page to go to.
 * @returns {import('../../stores/organize-store.js').Tool['zoom']} The size that they had.
 */
function fitPages({ id, view }, position) {
  changeView(id, { zoom: 'page-fit' });
  withViewer((viewer) => {
    if (position && position !== view.page) viewer.showPage(position);
    viewer.setZoom('page-fit');
  });
  return view.zoom;
}

/** Puts the tool away. The document stays as it was. */
export function endTool() {
  const { tool } = useOrganizeStore.getState();
  if (!tool) return;
  useOrganizeStore.setState({ tool: null });
  // Unless the person chose another size meanwhile.
  if (find(tool.id)?.view.zoom === 'page-fit') {
    changeView(tool.id, { zoom: tool.zoom });
    if (shownDocument()?.id === tool.id) withViewer((viewer) => viewer.setZoom(tool.zoom));
  }
  if (tool.kind === 'crop') void arrangeDocument(tool.id, pagesOf(tool.id));
}

// The tool belongs to the document on the screen and to Organize.
useWindowStore.subscribe(({ tab, workspace }) => {
  if (tab === 'workspace' && workspace !== 'organize') endTool();
});
useDocumentsStore.subscribe(({ activeId }) => {
  const { tool } = useOrganizeStore.getState();
  if (tool && tool.id !== activeId) endTool();
});
// Its frame would lie on other pages.
useEditsStore.subscribe((state, before) => {
  const { tool } = useOrganizeStore.getState();
  if (tool?.kind === 'crop' && state[tool.id]?.now !== before[tool.id]?.now) endTool();
});

/**
 * Finds the pages of a document as wholes, also where only a part is shown.
 *
 * @param {OpenDocument} document The document.
 * @returns {{ pages: ReturnType<typeof pagesOf>, isOther: boolean }} The pages, and whether any of
 *   them is larger than what is shown now.
 */
function wholePages(document) {
  const pages = pagesOf(document.id);
  const { wider, added } = useEditsStore.getState()[document.id] ?? { wider: new Map(), added: [] };
  const order = orderOf(document).map(({ crop, ...placed }) => {
    const copied = added[placed.page - document.filePages - 1];
    const whole = wider.get(copied?.type === 'copy' ? copied.page : placed.page);
    return { ...placed, ...(whole && { crop: whole }), wasCropped: crop !== undefined };
  });
  return { pages: { ...pages, order }, isOther: order.some((o) => o.wasCropped || o.crop) };
}

/**
 * Takes the crop tool. It shows the pages as wholes.
 *
 * @returns {Promise<void>} Resolves when the frame can be shown.
 */
export function startCrop() {
  return withPages(async ({ id }, order, { pages }) => {
    endTool();
    const document = find(id);
    if (!document) return;
    const page = pages[0] ?? 1;
    const { withPages: arranged, getPdf } = await loadEngine();
    const { pages: whole, isOther } = wholePages(document);
    const [before, after] = [getPdf(id), arranged(id, whole)];
    const position = order.findIndex((placed) => placed.page === page) + 1;
    if (!before || !after || position === 0) return;
    const [shown, all] = await Promise.all([before.getPage(position), after.getPage(position)]);
    const space = /** @type {CropTool['whole']} */ (all.view);
    const turns = all.rotate / 90;
    const now = /** @type {CropTool['whole']} */ (shown.view);
    const margins = marginsOf(space, turns, now);
    const zoom = fitPages(document, position);
    if (isOther) await arrangeDocument(id, whole, page);
    const tool = { id, page, zoom, scope: /** @type {const} */ ('chosen') };
    useOrganizeStore.setState({
      tool: { ...tool, kind: 'crop', whole: space, turns, margins },
      problem: null,
      said: null,
    });
  });
}

/**
 * Sets the frame around what is on its page.
 *
 * @returns {Promise<void>} Resolves when it is set.
 */
export async function fitCrop() {
  const { tool } = useOrganizeStore.getState();
  if (tool?.kind !== 'crop') return;
  try {
    const { getPdf } = await loadEngine();
    const pdf = getPdf(tool.id);
    const document = find(tool.id);
    if (!pdf || !document) return;
    const position = orderOf(document).findIndex(({ page }) => page === tool.page) + 1;
    const margins = await findContent(await pdf.getPage(position));
    if (margins) changeTool({ margins });
    else announce(tool.id, 'emptyPage', {}, false);
  } catch (error) {
    fail(error);
  }
}

/** Sets the frame around the whole page. */
export function resetCrop() {
  changeTool({ margins: NO_MARGINS });
}

/**
 * Crops the pages of the tool. A page that is too small for the margins stays as it is.
 *
 * @returns {Promise<void>} Resolves when it is done.
 */
export function applyCrop() {
  return withPages(async (document, order) => {
    const { tool } = useOrganizeStore.getState();
    if (tool?.kind !== 'crop' || tool.id !== document.id) return;
    const { id } = document;
    const { withPages: arranged } = await loadEngine();
    const [whole, shown] = [arranged(id, wholePages(document).pages), arranged(id, pagesOf(id))];
    if (!whole || !shown) return;
    const wanted = pagesOfTool(tool, order);
    const [wholes, spaces] = await Promise.all([readSpaces(whole), readSpaces(shown)]);
    /** @type {number[]} */
    const positions = [];
    let tooSmall = 0;
    const after = order.map((placed, index) => {
      const [all, now] = [wholes[index], spaces[index]];
      if (!all || !now || (wanted && !wanted.includes(placed.page))) return placed;
      const box = boxOf(all.box, all.turns, tool.margins);
      if (!box) tooSmall += 1;
      if (!box || isSameBox(box, now.box)) return placed;
      positions.push(index + 1);
      return { ...placed, crop: box };
    });
    endTool();
    if (positions.length > 0) {
      const values = { count: positions.length, pages: writePageRanges(positions) };
      setOrder(id, after, tool.page, tooSmall > 0 ? 'croppedSome' : 'cropped', values, true);
    } else if (tooSmall > 0) {
      announce(id, 'tooSmall', {}, true);
    }
  });
}

/**
 * Takes the tool for a header and footer, page numbers or a watermark. What the document has of it is
 * changed then.
 *
 * @param {StampKind} kind Which one.
 * @returns {Promise<void>} Resolves when it can be used.
 */
export function startStamp(kind) {
  return withPages(async (document, order, { pages }) => {
    const { id, name } = document;
    const edits = useEditsStore.getState()[id];
    const known = edits?.now.stamps[kind];
    const about = {
      // In English like everything that is written on pages here, so that the fonts have its signs.
      date: new Intl.DateTimeFormat('en-GB', { dateStyle: 'long' }).format(new Date()),
      file: name.replace(/\.pdf$/i, ''),
    };
    let draft = known ?? firstStamp(kind, about);
    if (draft.kind === 'header') draft = { ...draft, ...about };
    if (draft.kind === 'watermark' && draft.source === 'picture' && !draft.image) {
      const found = await pictureInFile(id, order.length);
      draft = { ...draft, image: found?.image ?? null };
    }
    endTool();
    const zoom = fitPages(find(id) ?? document);
    const page = pages[0] ?? 1;
    const scope = draft.pages ? 'same' : 'all';
    useOrganizeStore.setState({
      tool: { kind: 'stamp', id, page, zoom, scope, draft, isNew: !known },
      problem: null,
      said: null,
    });
  });
}

/**
 * Takes the picture of the watermark that the file has.
 *
 * @param {number} id The document.
 * @param {number} count Its pages.
 * @returns {Promise<Awaited<ReturnType<typeof keepPicture>>>} The picture, or null when it cannot be
 *   read. The person can choose another one then.
 */
async function pictureInFile(id, count) {
  const edits = useEditsStore.getState()[id];
  const layer = edits?.stampLayers.watermark;
  const [{ withPages: arranged }, { takePicture }] = await Promise.all([
    loadEngine(),
    import('../../services/pdf/stamp-picture.js'),
  ]);
  const pdf = arranged(id, { order: null, added: [], files: [] });
  if (!layer || !pdf) return null;
  const pages =
    edits.fileStamps.watermark?.pages ?? Array.from({ length: count }, (_, index) => index + 1);
  const file = await takePicture(pdf, layer, pages);
  return file && keepPicture(id, file);
}

/**
 * Lets the person choose the picture of the watermark.
 *
 * @returns {Promise<void>} Resolves when it is there, or when the person cancelled.
 */
export async function choosePicture() {
  const { tool } = useOrganizeStore.getState();
  if (tool?.kind !== 'stamp') return;
  try {
    const file = await pickPicture();
    if (!file) return;
    const picture = await keepPicture(tool.id, file);
    if (!picture) {
      useOrganizeStore.setState({ problem: 'NOT_A_PICTURE' });
      return;
    }
    const { image, width, height } = picture;
    useOrganizeStore.setState({ problem: null });
    changeDraft({ source: 'picture', image, ratio: width / height, angle: 0, width: 0.5 });
  } catch (error) {
    fail(error);
  }
}

/** Puts the header, page numbers or watermark of the tool on the pages. */
export function applyStamp() {
  const { tool } = useOrganizeStore.getState();
  const document = tool && find(tool.id);
  if (tool?.kind !== 'stamp' || !document) return;
  const { id, draft, isNew } = tool;
  const { kind } = draft;
  const stamp = { ...draft, pages: pagesOfTool(tool, orderOf(document)) };
  endTool();
  edit(id, { type: 'stamp', kind, stamp });
  announce(id, `${isNew ? 'stamped' : 'changed'}.${kind}`, {}, true);
}

/**
 * Takes the header, page numbers or watermark away.
 *
 * @param {StampKind} kind Which one.
 * @returns {Promise<void>} Resolves when it is done.
 */
export function removeStamp(kind) {
  return withPages(({ id }) => {
    endTool();
    if (!useEditsStore.getState()[id]?.now.stamps[kind]) return;
    edit(id, { type: 'stamp', kind, stamp: null });
    announce(id, `unstamped.${kind}`, {}, true);
  });
}
