/**
 * @file Writes when a file was opened, the way people say it.
 */

/**
 * Writes the time for today, "Yesterday", or the date. The year is only there when it is another.
 *
 * @param {Date} opened When it was.
 * @param {Date} now The time now.
 * @param {string} language For example `en-GB`.
 * @returns {string} For example `Today, 10:12`.
 */
export function formatOpened(opened, now, language) {
  const dayOf = (/** @type {Date} */ date) =>
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
  const days = dayOf(now) - dayOf(opened);
  if (days === 0 || days === 1) {
    const word = new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(-days, 'day');
    const day = word.charAt(0).toLocaleUpperCase(language) + word.slice(1);
    if (days === 1) return day;
    const time = new Intl.DateTimeFormat(language, { timeStyle: 'short' }).format(opened);
    return `${day}, ${time}`;
  }
  const isThisYear = opened.getFullYear() === now.getFullYear();
  return new Intl.DateTimeFormat(language, {
    day: 'numeric',
    month: 'short',
    year: isThisYear ? undefined : 'numeric',
  }).format(opened);
}
