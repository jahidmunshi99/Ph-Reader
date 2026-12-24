/**
 * @file Opens the dialog for recognizing text, and puts what it says into words.
 */
import { activeDocument, useDocumentsStore } from '../../stores/documents-store.js';
import { isRecognising, useRecogniseStore } from '../../stores/recognise-store.js';
import { openWorkspace, showDialog } from '../../stores/window-store.js';

/** @typedef {import('../../stores/recognise-store.js').Job} Job */

/**
 * Goes to Process and asks how to recognize text. Without a document, or while text is being
 * recognized, it only goes to Process.
 *
 * @param {number[] | null} [pages] Pages to begin with; without them the scans of the document.
 */
export function askToRecognise(pages = null) {
  openWorkspace('process');
  const document = activeDocument(useDocumentsStore.getState());
  if (document?.state !== 'ready' || isRecognising()) return;
  if (!document.mayEdit && !document.mayExtract) return;
  useRecogniseStore.setState({ wishedPages: pages });
  showDialog('recognise');
}

/**
 * Says how long a job still takes.
 *
 * @param {import('i18next').TFunction} t The texts.
 * @param {Job} job The job.
 * @returns {string | null} The words, or null while that is not known.
 */
export function writeTimeLeft(t, { minutesLeft }) {
  if (minutesLeft === null) return null;
  if (minutesLeft < 1) return t('recognise.secondsLeft');
  return t('recognise.minutesLeft', { count: Math.ceil(minutesLeft) });
}

/**
 * Says which languages and how long.
 *
 * @param {import('i18next').TFunction} t The texts.
 * @param {Job} job The job.
 * @returns {string} One line.
 */
export function writeAbout(t, job) {
  const languages = job.wishes.languages.map((id) => t(`recognise.language.${id}`)).join(' + ');
  const left = writeTimeLeft(t, job);
  return left ? t('recognise.about', { languages, left }) : languages;
}
