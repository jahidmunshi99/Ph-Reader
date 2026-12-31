/**
 * @file Changes words that a page has already. New words stand in their place: a text box that says
 * which letters it replaces. The file itself changes when the document is saved.
 */
import { useEffect, useState } from 'react';
import { complete, turnBack, uprightRect } from '../../services/marks/geometry.js';
import { isJoined, ownWords } from '../../services/marks/old-words.js';
import { BASELINE, foreignSign, PADDING } from '../../services/marks/text.js';
import { logProblem } from '../../services/native/log.js';
import { findWords } from '../../services/native/marks.js';
import { baseOf, positionOf } from '../../services/pdf/arranged.js';
import { changeMark, pagesOf, startEdits, useEditsStore } from '../../stores/edits-store.js';
import { loadEngine, passwordOf } from '../../stores/loading.js';
import { selectMark, useReviewStore } from '../../stores/review-store.js';
import { shownDocument } from '../reader/reader-actions.js';
import { newMark } from '../review/review-actions.js';

/**
 * @typedef {import('../../services/native/marks.js').Mark} Mark
 * @typedef {import('../../services/marks/old-words.js').Run} Run
 * @typedef {import('../../services/marks/old-words.js').Letters} Letters
 * @typedef {import('../../services/pdf/page-words.js').Look} Look
 * @typedef {import('../../services/pdf/mark-layers.js').MarkLayer} MarkLayer
 *
 * @typedef {object} Known What was read of a document.
 * @property {Map<string, Promise<Run[]>>} runs The words of pages.
 * @property {Map<string, Promise<Look | null>>} looks How words look, by their place.
 */

/** @type {WeakMap<object, Known>} */
const known = new WeakMap();

/**
 * Finds a document and what is known of it.
 *
 * @param {number} id The document.
 * @returns {Promise<{ about: Known, reader: typeof import('../../services/pdf/page-words.js'),
 *   pageOf: (page: number) => Promise<import('pdfjs-dist').PDFPageProxy | null> } | null>} What is known,
 *   how to read more, and how to find a page by its lasting number. Null when it was closed.
 */
async function open(id) {
  const [{ getPdf }, reader] = await Promise.all([
    loadEngine(),
    import('../../services/pdf/page-words.js'),
  ]);
  const pdf = getPdf(id);
  if (!pdf) return null;
  const base = baseOf(pdf);
  const about = known.get(base) ?? { runs: new Map(), looks: new Map() };
  known.set(base, about);
  const pageOf = async (/** @type {number} */ page) => {
    const position = positionOf(pdf, page);
    return position ? pdf.getPage(position) : null;
  };
  return { about, pageOf, reader };
}

const placeOf = (/** @type {number} */ page, /** @type {Mark['rect']} */ area) =>
  `${page} ${area.map((side) => side.toFixed(2)).join(' ')}`;

/**
 * Finds the words of a page.
 *
 * @param {number} id The document.
 * @param {number} page The lasting number of the page.
 * @param {number} turns Quarter turns to the right with which they stand upright.
 * @returns {Promise<Run[]>} The words.
 */
async function runsOf(id, page, turns) {
  const from = await open(id);
  if (!from) return [];
  const key = `${page} ${turns}`;
  const { runs } = from.about;
  const read = async () => {
    const found = await from.pageOf(page);
    return found ? from.reader.readRuns(found, turns) : [];
  };
  const reading = runs.get(key) ?? read();
  runs.set(key, reading);
  reading.catch(() => runs.delete(key));
  return reading;
}

/**
 * Finds out how words look.
 *
 * @param {number} id The document.
 * @param {number} page The lasting number of their page.
 * @param {number} turns As in {@link runsOf}.
 * @param {Mark['rect']} area Where they are.
 * @returns {Promise<Look | null>} Their look, or null when they are not there.
 */
async function lookOf(id, page, turns, area) {
  const from = await open(id);
  if (!from) return null;
  const key = placeOf(page, area);
  const { looks } = from.about;
  const read = async () => {
    const runs = await runsOf(id, page, turns);
    const run = runs.find((item) => placeOf(page, item.area) === key);
    const found = run && (await from.pageOf(page));
    return found ? from.reader.readLook(found, run) : null;
  };
  const reading = looks.get(key) ?? read();
  looks.set(key, reading);
  reading.catch(() => looks.delete(key));
  return reading;
}

/**
 * Finds the words of a page that can be changed.
 *
 * @param {number} id The document.
 * @param {MarkLayer} layer The page.
 * @param {readonly (Mark | null)[]} marks What is on it. Words that it replaces are not there any more.
 * @returns {{ runs: Run[], isEmpty: boolean }} The words, none until they are read, and whether the page
 *   has none at all.
 */
export function useRuns(id, { page, turns }, marks) {
  const [runs, setRuns] = useState(/** @type {Run[] | null} */ (null));
  useEffect(() => {
    let isOver = false;
    runsOf(id, page, turns).then(
      (found) => {
        if (!isOver) setRuns(found);
      },
      (error) => logProblem('words', error),
    );
    return () => {
      isOver = true;
    };
  }, [id, page, turns]);
  const gone = new Set(
    marks.flatMap((mark) => (mark?.replaces ? [placeOf(page, mark.replaces.area)] : [])),
  );
  return {
    runs: (runs ?? []).filter(({ area }) => !gone.has(placeOf(page, area))),
    isEmpty: runs?.length === 0,
  };
}

/**
 * Gives the letters of the font of the words that a mark replaces. After a crash they are read again.
 *
 * @param {Mark} mark The mark.
 * @returns {Letters | null} The letters, or null when they are not known yet or cannot be used.
 */
export function useLetters({ page, turns, replaces }) {
  const [letters, setLetters] = useState(/** @type {Letters | null} */ (null));
  const area = replaces?.area;
  useEffect(() => {
    const id = shownDocument()?.id;
    if (!area || id === undefined) return undefined;
    let isOver = false;
    lookOf(id, page, turns, area).then(
      (look) => {
        if (!isOver) setLetters(look?.letters ?? null);
      },
      (error) => logProblem('words', error),
    );
    return () => {
      isOver = true;
    };
  }, [page, turns, area]);
  return letters;
}

/** Counts the words that were chosen, so that only the last ones open. */
let turn = 0;

/**
 * Begins to change words of a page. When that is not possible the window says why.
 *
 * @param {number} id The document.
 * @param {MarkLayer} layer The page.
 * @param {Run} run The words.
 * @returns {Promise<void>} Resolves when the words can be written.
 */
export async function openWords(id, layer, run) {
  turn += 1;
  const own = turn;
  const { page, turns, box } = layer;
  useReviewStore.setState({ wordsProblem: null });
  selectMark(null);
  const fail = (/** @type {import('../../stores/review-store.js').WordsProblem} */ wordsProblem) =>
    useReviewStore.setState({ wordsProblem });
  if (isJoined(run.text)) {
    fail('SCRIPT');
    return;
  }
  try {
    const { added, files } = pagesOf(id);
    const changes = { operations: /** @type {[]} */ ([]), added, files };
    const [words, look] = await Promise.all([
      findWords({ id, password: passwordOf(id), changes }, page, run.area),
      lookOf(id, page, turns, run.area),
      startEdits(id),
    ]);
    // The person can have gone on meanwhile.
    const { tool, newTextBox } = useReviewStore.getState();
    if (own !== turn || tool || newTextBox || shownDocument()?.id !== id) return;
    if (words !== 'seen' || !look) {
      fail(words === 'unseen' ? 'UNSEEN' : 'NOT_FOUND');
      return;
    }
    const { letters, font, isBold, isItalic, color, paper } = look;
    const [dx, dy] = turnBack([-PADDING, BASELINE * run.size + PADDING], turns);
    const corner = /** @type {[number, number]} */ ([run.start[0] + dx, run.start[1] + dy]);
    /** @type {Mark} */
    const mark = {
      ...newMark('textBox', layer, color),
      author: '',
      box,
      width: 0,
      font,
      isBold,
      isItalic,
      fontSize: Math.round(run.size * 100) / 100,
      rect: uprightRect(corner, 1, 1, turns),
      replaces: { area: run.area, space: run.space, paper, hasFont: letters !== null },
    };
    useReviewStore.setState({ newTextBox: withWords(mark, run.text, letters) });
  } catch (error) {
    const { code } = /** @type {import('../../services/native/call.js').NativeError} */ (error);
    fail(code ?? 'INTERNAL');
    await logProblem('words', error);
  }
}

/**
 * Gives a mark whose words have one of the usual fonts.
 *
 * @param {Mark} mark The mark.
 * @returns {Mark} The mark without the font of the file.
 */
export function withoutOwn(mark) {
  const bare = { ...mark };
  delete bare.own;
  return bare;
}

/**
 * Gives a mark that replaces words other ones.
 *
 * @param {Mark} mark The mark.
 * @param {string} text The words. Without any the old ones are only gone.
 * @param {Letters | null} letters The letters of the font of the file, to use that when it has all of
 *   them.
 * @returns {Mark} The mark.
 */
export function withWords(mark, text, letters) {
  const own = letters && ownWords(letters, text);
  const isOwn = own !== null && typeof own !== 'string';
  return complete({ ...withoutOwn(mark), text, ...(isOwn && { own }) });
}

/**
 * Finds a sign that words on a page cannot have.
 *
 * @param {string} text The words.
 * @param {Letters | null} letters The letters of the font of the file, when it can be used.
 * @returns {{ sign: string, isPossible: boolean } | null} The sign, and whether it can be written at
 *   least in another font. Null when all are fine.
 */
export function missingSign(text, letters) {
  const own = letters ? ownWords(letters, text) : null;
  if (own && typeof own !== 'string') return null;
  const foreign = foreignSign(text);
  if (foreign) return { sign: foreign, isPossible: false };
  return own ? { sign: own, isPossible: true } : null;
}

/**
 * Takes words of a page away for good, also when they were replaced before.
 *
 * @param {number} id The document.
 * @param {Mark} mark The mark that replaces them.
 */
export function emptyWords(id, mark) {
  changeMark(id, withWords(mark, '', null));
}

/**
 * Writes the words of a mark in the font of the file again.
 *
 * @param {number} id The document.
 * @param {Mark} mark The mark that replaces words.
 */
export async function takeFileFont(id, mark) {
  const { page, turns, replaces } = mark;
  const look = replaces && (await lookOf(id, page, turns, replaces.area));
  const now = useEditsStore.getState()[id]?.now.marks.find((item) => item.id === mark.id);
  if (look && now) changeMark(id, withWords(now, now.text, look.letters));
}
