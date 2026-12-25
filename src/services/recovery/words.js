/**
 * @file Says in words how much was changed, and when it was kept.
 */
import { COUNTED } from './work.js';

/**
 * Lists what was changed.
 *
 * @param {import('i18next').TFunction} t Texts.
 * @param {string} language For example `en`.
 * @param {import('./work.js').Summary} summary How many of each.
 * @returns {string} For example "4 comments, 1 text box".
 */
export function describeSummary(t, language, summary) {
  const parts = COUNTED.flatMap((kind) => {
    const count = summary[kind];
    return count ? [t(`recovery.count.${kind}`, { count })] : [];
  });
  if (parts.length === 0) return t('recovery.count.none');
  return new Intl.ListFormat(language, { type: 'unit' }).format(parts);
}

/**
 * Says when work was kept.
 *
 * @param {import('i18next').TFunction} t Texts.
 * @param {string} language For example `en`.
 * @param {Date} kept When it was.
 * @param {Date} now The time now.
 * @returns {string} For example "kept at 16:42"; with the day when it was not today.
 */
export function describeTime(t, language, kept, now) {
  const time = new Intl.DateTimeFormat(language, { timeStyle: 'short' }).format(kept);
  if (kept.toDateString() === now.toDateString()) return t('recovery.keptAt', { time });
  const day = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short' }).format(kept);
  return t('recovery.keptOn', { day, time });
}
