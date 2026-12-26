/**
 * @file Finds words in the text of a page. Without PDF.js, so that it can be tested alone.
 */

/**
 * @typedef {{ str: string, hasEOL: boolean }} TextItem A piece of text as PDF.js gives it.
 * @typedef {{ isExact: boolean, isWholeWord: boolean }} Options `isExact` tells capital letters and
 *   accents apart.
 * @typedef {{ item: number, offset: number }} Point A character in a piece that is not empty; the
 *   pieces are counted from 0.
 *
 * @typedef {object} PageText
 * @property {string} text All text of the page, with a line break where a line ends.
 * @property {number[]} starts Where each piece that is not empty begins in `text`.
 *
 * @typedef {object} Match
 * @property {number} page The page, from 1.
 * @property {Point} from Its first character.
 * @property {Point} to Its last character.
 * @property {string} before Words before it.
 * @property {string} words What was found.
 * @property {string} after Words after it.
 * @property {string} [mark] The mark whose comment or answer holds the words. `from` and `to` are places
 *   in that text then.
 */

/** Characters around a match that are shown with it. */
const AROUND = 36;

/** Signs that cannot be seen, and that programs put into words in different ways. */
const INVISIBLE = /[\u00ad\u200b-\u200d\u2060\ufeff]/;
const ACCENT = /[\u0300-\u036f]/g;
const SPACE = /\s/;
/** Scripts without spaces between words; a line can end inside a word. */
const NO_SPACES = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;

/**
 * Joins the pieces of a page.
 *
 * @param {TextItem[]} items The pieces.
 * @returns {PageText} The text and where each piece is.
 */
export function joinItems(items) {
  let text = '';
  /** @type {number[]} */
  const starts = [];
  for (const { str, hasEOL } of items) {
    if (str) starts.push(text.length);
    text += str;
    if (hasEOL) text += '\n';
  }
  return { text, starts };
}

/**
 * Writes one character the way it is compared.
 *
 * @param {string} char The character.
 * @param {boolean} isExact Keeps capital letters and accents.
 * @returns {string} None, one or more characters.
 */
function simplify(char, isExact) {
  if (char < '\u0080') return isExact ? char : char.toLowerCase();
  if (INVISIBLE.test(char)) return '';
  if (char === '’' || char === '‘') return "'";
  if (char === '“' || char === '”') return '"';
  if (char === '‐' || char === '‑') return '-';
  const plain = char.normalize('NFKD');
  return isExact ? plain : plain.replace(ACCENT, '').toLowerCase();
}

/**
 * Writes a text the way it is compared, and remembers where every character comes from.
 *
 * @param {string} text The text.
 * @param {boolean} isExact Keeps capital letters and accents.
 * @returns {{ plain: string, origins: number[] }} The text, and for each of its characters the place
 *   in the first one.
 */
function toComparable(text, isExact) {
  let plain = '';
  /** @type {number[]} */
  const origins = [];
  let at = 0;
  for (const char of text) {
    let added = simplify(char, isExact);
    if (SPACE.test(char)) {
      const last = plain.at(-1) ?? ' ';
      if (char === '\n' && last === '-' && /\p{L}/u.test(plain.at(-2) ?? '')) {
        // A word that is divided at the end of a line.
        plain = plain.slice(0, -1);
        origins.pop();
        added = '';
      } else {
        added = last === ' ' || (char === '\n' && NO_SPACES.test(last)) ? '' : ' ';
      }
    }
    for (let index = 0; index < added.length; index++) origins.push(at);
    plain += added;
    at += char.length;
  }
  return { plain, origins };
}

/**
 * Makes the pattern for a query.
 *
 * @param {string} query What the person typed.
 * @param {Options} options How to compare.
 * @returns {RegExp | null} The pattern, or null when there is nothing to look for.
 */
export function toPattern(query, { isExact, isWholeWord }) {
  const { plain } = toComparable(query.trim(), isExact);
  if (!plain) return null;
  const words = plain
    .replace(/[$()*+.?[\\\]^{|}]/g, '\\$&')
    // A hyphen at the end of a line is taken out of the text, so it can be missing.
    .replace(/-/g, '-?');
  if (!/[^-?]/.test(words)) return new RegExp(plain, 'gu');
  const letter = '[\\p{L}\\p{N}\\p{M}_]';
  return new RegExp(isWholeWord ? `(?<!${letter})${words}(?!${letter})` : words, 'gu');
}

/**
 * Finds all matches on a page.
 *
 * @param {PageText} pageText The text of the page.
 * @param {number} page The page, from 1.
 * @param {RegExp} pattern From `toPattern`.
 * @param {boolean} isExact The same as for the pattern.
 * @returns {Match[]} The matches in the order of the text.
 */
export function findOnPage({ text, starts }, page, pattern, isExact) {
  const { plain, origins } = toComparable(text, isExact);
  /** @type {Match[]} */
  const matches = [];
  for (const { 0: found, index } of plain.matchAll(pattern)) {
    const from = origins[index] ?? 0;
    const last = origins[index + found.length - 1] ?? from;
    const end = last + (String.fromCodePoint(text.codePointAt(last) ?? 32).length || 1);
    matches.push({
      page,
      from: pointAt(starts, from),
      to: pointAt(starts, last),
      before: shorten(text.slice(Math.max(0, from - AROUND), from), from > AROUND, false),
      words: text.slice(from, end).replace(/\s+/g, ' '),
      after: shorten(text.slice(end, end + AROUND), false, text.length > end + AROUND),
    });
  }
  return matches;
}

/**
 * Finds all matches in comments and their answers.
 *
 * @param {readonly Pick<import('../native/marks.js').Mark, 'id' | 'text' | 'replies'>[]} marks The marks
 *   of a page.
 * @param {number} page The page, from 1.
 * @param {RegExp} pattern From `toPattern`.
 * @param {boolean} isExact The same as for the pattern.
 * @returns {Match[]} The matches in the order of the marks.
 */
export function findInComments(marks, page, pattern, isExact) {
  return marks.flatMap(({ id, text, replies }) =>
    [text, ...replies.map((reply) => reply.text)].flatMap((words) =>
      findOnPage({ text: words, starts: [0] }, page, pattern, isExact).map((match) => ({
        ...match,
        mark: id,
      })),
    ),
  );
}

/**
 * Tells if a match is in the text of the page itself.
 *
 * @param {Match} match The match.
 * @returns {boolean} False when it is in a comment.
 */
export function isOnPage({ mark }) {
  return mark === undefined;
}

/**
 * Finds the piece a character is in.
 *
 * @param {number[]} starts Where the pieces begin.
 * @param {number} at Place in the text of the page.
 * @returns {Point} The piece and the place in it.
 */
function pointAt(starts, at) {
  let low = 0;
  let high = starts.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if ((starts[middle] ?? 0) <= at) low = middle;
    else high = middle - 1;
  }
  return { item: low, offset: at - (starts[low] ?? 0) };
}

/**
 * Cuts the words around a match at spaces.
 *
 * @param {string} text The characters.
 * @param {boolean} isCutBefore Whether more comes before them.
 * @param {boolean} isCutAfter Whether more comes after them.
 * @returns {string} Whole words, with "…" where something is missing.
 */
function shorten(text, isCutBefore, isCutAfter) {
  let words = text.replace(/\s+/g, ' ');
  if (isCutBefore) words = `…${words.replace(/^\S* /, '')}`;
  if (isCutAfter) words = `${words.replace(/ \S*$/, '')}…`;
  return words;
}
