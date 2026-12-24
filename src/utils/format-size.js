/**
 * @file Writes the size of files.
 */

/** Bytes in a megabyte, as mail programs and disks count them. */
export const MEGABYTE = 1_000_000;

/**
 * Writes a size with one digit after the point.
 *
 * @param {number} bytes The size.
 * @param {string} language Language for the number.
 * @returns {string} For example `4.2 MB` or `85 kB`.
 */
export function formatSize(bytes, language) {
  const isLarge = bytes >= MEGABYTE / 10;
  return new Intl.NumberFormat(language, {
    style: 'unit',
    unit: isLarge ? 'megabyte' : 'kilobyte',
    maximumFractionDigits: isLarge ? 1 : 0,
  }).format(isLarge ? bytes / MEGABYTE : Math.ceil(bytes / 1000));
}
