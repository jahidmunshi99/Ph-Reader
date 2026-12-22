/**
 * @file Joins class names.
 */

/**
 * Joins class names and leaves out the empty ones.
 *
 * @param {(string | false | null | undefined)[]} names Class names, or a falsy value to skip.
 * @returns {string} One string for `className`.
 */
export function classNames(...names) {
  return names.filter(Boolean).join(' ');
}
