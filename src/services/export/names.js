/**
 * @file Names of files that are made from one document.
 */

/** Files are in the right order in every program when their numbers have the same length. */
const LEAST_DIGITS = 3;

/**
 * Writes a number for the name of a file.
 *
 * @param {number} number The number.
 * @param {number} highest The highest number that can come.
 * @returns {string} Such as `004`.
 */
export function writeNumber(number, highest) {
  return String(number).padStart(Math.max(LEAST_DIGITS, String(highest).length), '0');
}

/**
 * Makes the name of a file.
 *
 * @param {string} pattern What the person wants, such as `Report-{page}`.
 * @param {number} page The page.
 * @param {number} pageCount Pages of the document.
 * @returns {string} The name without an ending. The page is always in it.
 */
export function nameFor(pattern, page, pageCount) {
  const number = writeNumber(page, pageCount);
  const words = pattern.trim();
  return words.includes('{page}') ? words.replaceAll('{page}', number) : `${words}-${number}`;
}

/**
 * Takes the ending from the name of a file.
 *
 * @param {string} name Such as `Report.pdf`.
 * @returns {string} Such as `Report`.
 */
export function stemOf(name) {
  return name.replace(/(?<=.)\.[^.]*$/, '');
}
