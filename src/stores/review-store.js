/**
 * @file What the person does with marks and objects at the moment: the tool, the chosen one and what
 * the panel beside the pages shows. Nothing here is saved.
 */
import { create } from 'zustand';
import { useDocumentsStore } from './documents-store.js';
import { useWindowStore } from './window-store.js';

/**
 * @typedef {'highlight' | 'underline' | 'strikeThrough'} WordTool Tools for words.
 * @typedef {'rectangle' | 'ellipse' | 'line' | 'arrow'} ShapeTool
 * @typedef {WordTool | ShapeTool | 'note' | 'textBox' | 'drawing' | 'stamp' | 'cover'} Tool Cover is only for Edit.
 * @typedef {typeof STAMPS[number]} Stamp
 *
 * @typedef {object} ReviewState
 * @property {Tool | null} tool What a click or drag on a page makes; null chooses marks and text.
 * @property {Stamp} stamp The word of the next stamp.
 * @property {string | null} selectedId The chosen mark.
 * @property {boolean} isWriting Whether the comment of the chosen mark is being written.
 * @property {import('../services/native/marks.js').Mark | null} newTextBox A text box that has no
 *   words yet and is not in the document.
 * @property {boolean} isStreamOpen Whether the comments are shown beside the pages.
 * @property {'all' | 'open' | 'mine' | 'resolved'} filter Which comments are listed.
 * @property {'page' | 'newest'} order How they are sorted.
 * @property {{ marker: string, pen: string, width: number }} style Colours and width for new marks.
 * @property {ObjectStyle} objectStyle How new objects look.
 * @property {import('../services/native/call.js').ErrorCode | 'NOT_A_PICTURE' | null} pictureProblem
 *   Why the last picture was not added.
 * @property {WordsProblem | null} wordsProblem Why words of a page could not be changed.
 *
 * @typedef {import('../services/native/call.js').ErrorCode | 'SCRIPT' | 'UNSEEN' | 'NOT_FOUND'} WordsProblem
 *   Their script is not possible yet, they are only a picture, or they cannot be taken out.
 *
 * @typedef {object} ObjectStyle
 * @property {'sans' | 'serif' | 'mono'} font Font of words.
 * @property {number} fontSize Their size.
 * @property {boolean} isBold Whether they are bold.
 * @property {boolean} isItalic Whether they lean.
 * @property {string} color Colour of words and lines.
 * @property {string | null} fill Colour inside shapes.
 * @property {number} width Width of lines.
 * @property {string} cover Colour of overlays.
 */

/** Words of stamps, as keys of `review.stamp`. */
export const STAMPS = /** @type {const} */ ([
  'approved',
  'notApproved',
  'draft',
  'final',
  'confidential',
  'forComment',
]);

/** Colours of highlights, light enough to read the words. They go into the file. */
export const MARKER_COLORS = ['#ffe36e', '#b9eba0', '#a9d2ff', '#ffc2da'];
/** Colours of everything else. */
export const PEN_COLORS = ['#d92d20', '#1557b0', '#1e7a3e', '#111418'];
/** Colours of overlays and inside shapes, for paper. */
export const FILL_COLORS = ['#ffffff', '#e8eaed', '#ffe36e', '#a9d2ff', '#111418'];

/** Widths of lines. */
export const WIDTHS = [1, 2, 4];

/** @type {ReviewState} */
export const INITIAL_REVIEW = {
  tool: null,
  stamp: 'approved',
  selectedId: null,
  isWriting: false,
  newTextBox: null,
  isStreamOpen: true,
  filter: 'all',
  order: 'page',
  style: { marker: '#ffe36e', pen: '#d92d20', width: 2 },
  objectStyle: {
    font: 'sans',
    fontSize: 14,
    isBold: false,
    isItalic: false,
    color: '#111418',
    fill: null,
    width: 2,
    cover: '#ffffff',
  },
  pictureProblem: null,
  wordsProblem: null,
};

export const useReviewStore = create(() => INITIAL_REVIEW);

const { setState: set } = useReviewStore;

// The chosen mark belongs to the document that is shown.
useDocumentsStore.subscribe((state, before) => {
  if (state.activeId !== before.activeId) putAway();
});
// Review has other tools than Edit, and marks cannot be chosen in the other one.
useWindowStore.subscribe((state, before) => {
  if (state.workspace !== before.workspace) putAway();
});

/** Puts the tool away and chooses nothing. Words that are being written on a page stay there. */
function putAway() {
  const field = document.activeElement;
  if (field instanceof HTMLTextAreaElement) field.blur();
  set({
    selectedId: null,
    isWriting: false,
    newTextBox: null,
    tool: null,
    pictureProblem: null,
    wordsProblem: null,
  });
}

/**
 * Takes a tool, or puts it away.
 *
 * @param {Tool | null} tool Which one.
 * @param {Stamp} [stamp] The word, for a stamp.
 */
export function takeTool(tool, stamp) {
  set((state) => ({ tool, stamp: stamp ?? state.stamp, selectedId: null, isWriting: false }));
}

/**
 * Chooses a mark.
 *
 * @param {string | null} selectedId The mark, or null for none.
 * @param {boolean} [isWriting] Goes to its comment.
 */
export function selectMark(selectedId, isWriting = false) {
  set({ selectedId, isWriting });
}

/**
 * Remembers colours and widths for the next marks.
 *
 * @param {Partial<ReviewState['style']>} change What is different.
 */
export function setStyle(change) {
  set((state) => ({ style: { ...state.style, ...change } }));
}

/**
 * Remembers how the next objects look.
 *
 * @param {Partial<ObjectStyle>} change What is different.
 */
export function setObjectStyle(change) {
  set((state) => ({ objectStyle: { ...state.objectStyle, ...change } }));
}

/** Shows or hides the comments beside the pages. */
export function toggleStream() {
  set((state) => ({ isStreamOpen: !state.isStreamOpen }));
}
