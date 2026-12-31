/**
 * @file Puts exports into words, for their dialog, the Jobs panel and the message at the top.
 */
import { showFile } from '../../services/native/conversion.js';
import { logProblem } from '../../services/native/log.js';

/** @typedef {import('../../stores/export-store.js').ExportJob} ExportJob */

/**
 * Says what is being done.
 *
 * @param {import('i18next').TFunction} t The texts.
 * @param {ExportJob} job The export.
 * @returns {string} A few words.
 */
export function writeTitle(t, { kind }) {
  return t(`convert.running.${kind}`);
}

/**
 * Says how far it is.
 *
 * @param {import('i18next').TFunction} t The texts.
 * @param {ExportJob} job An export of pages.
 * @returns {string} One line.
 */
export function writeStep(t, { pages, read }) {
  const page = pages[Math.min(read, pages.length - 1)];
  const number = Math.min(read + 1, pages.length);
  return t('convert.running.step', { page, number, count: pages.length });
}

/**
 * Says how an export ended.
 *
 * @param {import('i18next').TFunction} t The texts.
 * @param {ExportJob} job An export that is over.
 * @returns {{ title: string, text: string }} What happened, and what there is now.
 */
export function writeResult(t, { kind, state, count, folder, problem, unread, name, opened }) {
  const kept =
    count > 0 ? t('convert.result.kept', { count, folder }) : t('convert.result.nothing');
  const parts = [];
  if (state === 'saved') {
    parts.push(
      kind === 'office' ? (opened?.name ?? '') : t('convert.result.folder', { folder }),
      ...(kind === 'office' ? [] : [t('convert.notChanged', { name })]),
    );
  } else if (state === 'empty') parts.push(t('convert.result.emptyText'));
  else {
    if (state === 'failed' && problem) parts.push(t(`error.${problem}`));
    if (kind !== 'office') parts.push(kept);
  }
  if (unread > 0) parts.push(t('convert.result.unread', { count: unread }));
  const title = {
    saved: kind === 'office' ? t('convert.result.office') : t('convert.result.saved', { count }),
    empty: t('convert.result.empty'),
    failed: t(kind === 'office' ? 'convert.result.officeFailed' : 'convert.result.failed'),
    cancelled: t('convert.result.stopped'),
    running: '',
  }[state];
  return { title, text: parts.join(' ') };
}

/**
 * Shows a new file in the file manager.
 *
 * @param {Pick<ExportJob, 'file'>} job What made it.
 * @returns {Promise<string | null>} Code of the error when it is not there any more, or null.
 */
export async function showInFolder({ file }) {
  if (file === null) return null;
  try {
    await showFile(file);
    return null;
  } catch (error) {
    void logProblem('show file', error);
    return /** @type {{ code?: string }} */ (error).code ?? 'INTERNAL';
  }
}
