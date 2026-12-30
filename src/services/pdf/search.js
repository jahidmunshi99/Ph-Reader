/**
 * @file Searches the text of whole documents, a few pages at a time.
 */
import { baseOf, pageAt } from './arranged.js';
import { getPdf } from './engine.js';
import { findInComments, findOnPage, joinItems, toPattern } from './text-search.js';

/**
 * @typedef {import('./engine.js').Pdf} Pdf
 * @typedef {import('./text-search.js').PageText} PageText
 * @typedef {import('./text-search.js').Match} Match
 * @typedef {{ matches: Match[], withoutText: number[], searched: number }} Found What was found so
 *   far; `withoutText` lists pages that hold no text, such as scans.
 */

/** Milliseconds of work before the window may draw again and the results are reported. */
const SLICE = 40;

/** Texts of pages that were read already, by their lasting numbers. @type {WeakMap<Pdf, Map<number, PageText>>} */
const texts = new WeakMap();

/**
 * Reads the text of a page.
 *
 * @param {Pdf} pdf The document.
 * @param {number} number The page.
 * @returns {Promise<PageText>} Its text; empty when the page cannot be read.
 */
export async function readText(pdf, number) {
  const base = baseOf(pdf);
  const kept = texts.get(base) ?? new Map();
  texts.set(base, kept);
  const lasting = pageAt(pdf, number).page;
  let text = kept.get(lasting);
  if (!text) {
    try {
      const page = await pdf.getPage(number);
      const { items } = await page.getTextContent({ disableNormalization: true });
      text = joinItems(items.flatMap((item) => ('str' in item ? [item] : [])));
    } catch {
      // Its pages without text are named to the person, and so is this one.
      text = joinItems([]);
    }
    kept.set(lasting, text);
  }
  return text;
}

/**
 * Searches a document from its first page.
 *
 * @param {number} id The document.
 * @param {string} query What to find.
 * @param {import('./text-search.js').Options} options How to compare.
 * @param {(found: Found) => void} onFound Called now and then, and at the end.
 * @param {AbortSignal} signal Ends the search.
 * @param {readonly import('../native/marks.js').Mark[]} [marks] Marks whose comments are searched too.
 * @returns {Promise<void>} Resolves at the end, also when it was ended or the document was closed.
 */
export async function searchDocument(id, query, options, onFound, signal, marks = []) {
  const pdf = getPdf(id);
  const pattern = toPattern(query, options);
  if (!pdf || !pattern) return;
  const marksByPage = Map.groupBy(marks, ({ page }) => page);
  /** @type {Match[]} */
  const matches = [];
  /** @type {number[]} */
  const withoutText = [];
  let last = performance.now();
  for (let page = 1; page <= pdf.numPages; page++) {
    const text = await readText(pdf, page);
    if (signal.aborted || getPdf(id) !== pdf) return;
    if (text.text.trim() === '') withoutText.push(page);
    else matches.push(...findOnPage(text, page, pattern, options.isExact));
    const own = marksByPage.get(pageAt(pdf, page).page) ?? [];
    matches.push(...findInComments(own, page, pattern, options.isExact));
    const isLast = page === pdf.numPages;
    if (!isLast && performance.now() - last < SLICE) continue;
    onFound({ matches: [...matches], withoutText: [...withoutText], searched: page });
    if (isLast) return;
    await new Promise((resolve) => setTimeout(resolve));
    if (signal.aborted) return;
    last = performance.now();
  }
}
