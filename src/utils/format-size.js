/**
 * @file Writes the size of files.
 */

/** Bytes in a megabyte, as mail programs and disks count them. */
export const MEGABYTE = 1_000_000;

/**
 * Writes a size, with one digit after the point for megabytes and for less than 10 kilobytes.
 *
 * @param {number} bytes The size.
 * @param {string} language Language for the number.
 * @returns {string} For example `4.2 MB` or `85 kB`.
 */
export function formatSize(bytes, language) {
  const isLarge = bytes >= MEGABYTE / 10;
  // Nothing that has content is written as 0.
  const size = isLarge ? bytes / MEGABYTE : Math.max(bytes / 1000, bytes > 0 ? 0.1 : 0);
  return new Intl.NumberFormat(language, {
    style: 'unit',
    unit: isLarge ? 'megabyte' : 'kilobyte',
    maximumFractionDigits: isLarge || size < 9.95 ? 1 : 0,
  }).format(size);
}
