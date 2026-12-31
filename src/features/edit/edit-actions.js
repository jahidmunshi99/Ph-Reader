/**
 * @file What the tools of Edit do: put new words, pictures, shapes and overlays on a page, and change
 * how they look. `words-actions.js` changes the words that a page has already.
 */
import {
  complete,
  isObject,
  moveMark,
  uprightRect,
  turnBack,
} from '../../services/marks/geometry.js';
import { logProblem } from '../../services/native/log.js';
import { pickPicture } from '../../services/native/pictures.js';
import {
  changeMark,
  edit,
  keepPicture,
  startEdits,
  useEditsStore,
} from '../../stores/edits-store.js';
import { setObjectStyle, takeTool, useReviewStore } from '../../stores/review-store.js';
import { openWorkspace } from '../../stores/window-store.js';
import { shownDocument } from '../reader/reader-actions.js';
import { withoutOwn } from './words-actions.js';
import { fit, middleOf, newMark, putMark, spaceBetween } from '../review/review-actions.js';

/**
 * @typedef {import('../../services/native/marks.js').Mark} Mark
 * @typedef {import('../../services/pdf/mark-layers.js').MarkLayer} MarkLayer
 * @typedef {import('../../stores/review-store.js').ShapeTool | 'textBox' | 'cover'} ObjectTool
 * @typedef {import('../../stores/review-store.js').ObjectStyle} ObjectStyle
 */

/** Points for each pixel of a picture, at 96 pixels to the inch. */
const POINTS = 0.75;
/** The largest part of the page that a new picture takes. */
const LARGEST_PART = 0.6;

/**
 * Takes a tool of Edit, or puts it away when it is in use.
 *
 * @param {ObjectTool} tool The tool.
 */
export function startObjectTool(tool) {
  openWorkspace('edit');
  takeTool(useReviewStore.getState().tool === tool ? null : tool);
}

/**
 * Makes the object of a tool between two points. When both are the same it gets a usual size.
 *
 * @param {ObjectTool} tool The tool.
 * @param {MarkLayer} layer The page.
 * @param {[number, number]} from Where the person began.
 * @param {[number, number]} to Where they are now.
 * @returns {Mark} The object.
 */
export function objectBetween(tool, layer, from, to) {
  const { objectStyle: style } = useReviewStore.getState();
  const object = {
    ...newMark(tool, layer, tool === 'cover' ? style.cover : style.color),
    ...spaceBetween(tool, layer, from, to),
    author: '',
    box: layer.box,
    width: tool === 'cover' || tool === 'textBox' ? 0 : style.width,
  };
  if (tool === 'textBox') {
    const { font, fontSize, isBold, isItalic } = style;
    return { ...object, font, fontSize, isBold, isItalic };
  }
  if (tool === 'rectangle' || tool === 'ellipse') object.fill = style.fill;
  return fit(complete(object), layer);
}

/**
 * Asks for a picture and puts it in the middle of what can be seen of the page.
 *
 * @returns {Promise<void>} Resolves when it is there, or when the person cancelled. When it fails the
 *   window says why.
 */
export async function addImage() {
  await placePicture(pickPicture);
}

/**
 * Puts a picture in the middle of what can be seen of the page, where it can be moved.
 *
 * @param {() => Promise<Uint8Array<ArrayBuffer> | null>} getFile Gives its file, or null for none.
 * @param {[width: number, height: number]} [largest] The most space that it takes, in points.
 * @returns {Promise<void>} As {@link addImage}.
 */
export async function placePicture(getFile, largest) {
  openWorkspace('edit');
  takeTool(null);
  useReviewStore.setState({ pictureProblem: null });
  const document = shownDocument();
  if (!document) return;
  const { id } = document;
  try {
    const file = await getFile();
    if (!file) return;
    await startEdits(id);
    const picture = await keepPicture(id, file);
    if (!picture) {
      useReviewStore.setState({ pictureProblem: 'NOT_A_PICTURE' });
      return;
    }
    // The person can have gone to another page or document while the dialog was open.
    const now = shownDocument();
    const middle = now?.id === id ? middleOf(now.view.page) : null;
    if (middle) await putMark(id, imageAt(middle, picture, largest));
  } catch (error) {
    const { code } = /** @type {import('../../services/native/call.js').NativeError} */ (error);
    useReviewStore.setState({ pictureProblem: code ?? 'INTERNAL' });
    await logProblem('picture', error);
  }
}

/**
 * Makes the object for a picture.
 *
 * @param {{ layer: MarkLayer, point: [number, number] }} middle Its page and middle.
 * @param {{ image: string, width: number, height: number }} picture Its name and size in pixels.
 * @param {[width: number, height: number]} [largest] The most space that it takes, in points.
 * @returns {Mark} The object.
 */
function imageAt({ layer, point: [x, y] }, picture, largest = [Infinity, Infinity]) {
  const { turns, box } = layer;
  const [pageWidth, pageHeight] = [box[2] - box[0], box[3] - box[1]];
  const [seenWidth, seenHeight] =
    turns % 2 === 0 ? [pageWidth, pageHeight] : [pageHeight, pageWidth];
  const factor = Math.min(
    POINTS,
    (seenWidth * LARGEST_PART) / picture.width,
    (seenHeight * LARGEST_PART) / picture.height,
    largest[0] / picture.width,
    largest[1] / picture.height,
  );
  const [width, height] = [picture.width * factor, picture.height * factor];
  const [dx, dy] = turnBack([-width / 2, height / 2], turns);
  const rect = uprightRect([x + dx, y + dy], width, height, turns);
  const object = { ...newMark('image', layer, '#000000'), author: '', width: 0, box };
  return fit({ ...object, rect, image: picture.image }, layer);
}

/**
 * Finds the chosen object.
 *
 * @param {number} id The document.
 * @returns {{ object: Mark | undefined, isTop: boolean, isBottom: boolean }} The object, and whether
 *   nothing on its page is above or below it.
 */
export function useChosenObject(id) {
  const selectedId = useReviewStore((state) => state.selectedId);
  const marks = useEditsStore((state) => state[id]?.now.marks);
  const object = marks?.find((mark) => mark.id === selectedId && isObject(mark));
  const beside = marks?.filter((mark) => isObject(mark) && mark.page === object?.page) ?? [];
  return { object, isTop: beside.at(-1) === object, isBottom: beside[0] === object };
}

/**
 * Changes how the chosen object looks, when it has that, and how the next ones look.
 *
 * @param {number} id The document.
 * @param {Mark | undefined} object The chosen object.
 * @param {Partial<ObjectStyle>} change What is different.
 */
export function changeLook(id, object, change) {
  setObjectStyle(change);
  if (!object) return;
  const { cover, ...rest } = change;
  const isWord = ['font', 'fontSize', 'isBold', 'isItalic'].some((key) => key in change);
  const isFit =
    object.kind === 'textBox'
      ? isWord || 'color' in change
      : object.kind === 'cover'
        ? cover !== undefined
        : object.kind !== 'image' && !isWord && cover === undefined;
  if (!isFit) return;
  // Only the size does not need another font.
  const isOtherFont = ['font', 'isBold', 'isItalic'].some((key) => key in change);
  const look = {
    ...(isOtherFont ? withoutOwn(object) : object),
    ...rest,
    ...(cover && { color: cover }),
  };
  const after = complete(look);
  changeMark(id, object.box && !object.replaces ? moveMark(after, [0, 0], object.box) : after);
}

/**
 * Puts an object one step forward or back.
 *
 * @param {number} id The document.
 * @param {Mark} object The object.
 * @param {1 | -1} step 1 for forward, -1 for back.
 */
export function arrange(id, object, step) {
  edit(id, { type: 'arrange', id: object.id, step });
}
