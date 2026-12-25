/**
 * @file Puts the properties of a document into names and values, for the panel and for copying.
 */
import { iso } from '../../services/pdf/facts.js';
import { WORDS } from '../../stores/properties-store.js';
import { formatSize } from '../../utils/format-size.js';
import { writeTime } from '../protect/signature-words.js';

/**
 * @typedef {import('i18next').TFunction} Translate
 * @typedef {readonly [string, string]} Row A name and its value.
 * @typedef {import('../../services/pdf/facts.js').Facts} Facts
 */

/**
 * Lists title, author, subject and keywords.
 *
 * @param {Translate} t Gives the words.
 * @param {Facts} facts What the document says.
 * @returns {Row[]} The rows.
 */
export function descriptionRows(t, facts) {
  return WORDS.map((word) => [t(`properties.word.${word}`), facts[word] || t('properties.notSet')]);
}

/**
 * Writes the size of a page.
 *
 * @param {Translate} t Gives the words.
 * @param {import('../../services/pdf/page-size.js').PageSize} size The size.
 * @returns {string} For example `A4 · 210 × 297 mm`.
 */
function writePageSize(t, { paper, isWide, width, height }) {
  if (!paper) return t('properties.otherPaper', { width, height });
  return t(isWide ? 'properties.paperWide' : 'properties.paper', { paper, width, height });
}

/**
 * Lists what is known about the file.
 *
 * @param {Translate} t Gives the words.
 * @param {string} language For example `en`.
 * @param {Pick<import('../../stores/documents-store.js').OpenDocument, 'pageCount' | 'size'>} document
 *   The document.
 * @param {Facts} facts What it says.
 * @param {import('../../services/pdf/page-size.js').PageSize | null} pageSize The size of a page.
 * @returns {Row[]} The rows.
 */
export function fileRows(t, language, { pageCount, size }, facts, pageSize) {
  const time = (/** @type {string} */ date) => writeTime(iso(date), language);
  const values = {
    created: time(facts.created),
    changed: time(facts.changed),
    creator: facts.creator,
    producer: facts.producer,
    version: facts.version,
    pageSize: pageSize ? writePageSize(t, pageSize) : '',
    pages: new Intl.NumberFormat(language).format(pageCount),
    size: formatSize(size, language),
  };
  return Object.entries(values).map(([key, value]) => [
    t(`properties.fact.${key}`),
    value || t('properties.notSet'),
  ]);
}

/** What is allowed or not, in the order of the panel. */
const ALLOWED = /** @type {const} */ (['print', 'copy', 'comment', 'fill', 'change']);

/**
 * Lists how a file is protected.
 *
 * @param {Translate} t Gives the words.
 * @param {import('../../services/native/protection.js').Protection} protection The protection.
 * @returns {Row[]} The rows.
 */
export function securityRows(t, { needsPassword, permissions }) {
  return [
    [t('protect.opensWith'), t(needsPassword ? 'protect.yes' : 'protect.no')],
    ...ALLOWED.map(
      (key) =>
        /** @type {const} */ ([
          t(`properties.permission.${key}`),
          t(permissions[key] ? 'protect.allowed' : 'protect.notAllowed'),
        ]),
    ),
  ];
}

/**
 * Says whether a file carries a font.
 *
 * @param {Translate} t Gives the words.
 * @param {import('../../services/native/properties.js').Font} font The font.
 * @returns {string} The words.
 */
export function writeFont(t, { isEmbedded }) {
  return t(isEmbedded ? 'properties.embedded' : 'properties.notEmbedded');
}

/**
 * Lists the fonts for copying.
 *
 * @param {Translate} t Gives the words.
 * @param {import('../../services/native/properties.js').Font[]} fonts The fonts.
 * @returns {Row[]} The rows.
 */
export function fontRows(t, fonts) {
  return fonts.map((font) => [
    font.name || t('properties.noFontName'),
    `${t(`properties.fontKind.${font.kind}`)}, ${writeFont(t, font)}`,
  ]);
}

/**
 * Lists what a file has besides its pages.
 *
 * @param {Translate} t Gives the words.
 * @param {import('../../services/pdf/contents.js').Contents} contents What was found.
 * @param {boolean | null} isSigned Whether it has a digital signature; null when that is not known.
 * @returns {Row[]} The rows.
 */
export function contentsRows(t, contents, isSigned) {
  const { fields, hasXfa, attachments, layers, hasScripts, isTagged } = contents;
  const none = t('properties.none');
  const count = (/** @type {number} */ number) => (number > 0 ? String(number) : none);
  const values = {
    form: hasXfa
      ? t('properties.xfa')
      : fields > 0
        ? t('properties.fields', { count: fields })
        : none,
    attachments: count(attachments),
    layers: count(layers),
    signatures: isSigned === null ? t('properties.notKnown') : isSigned ? t('protect.yes') : none,
    scripts: t(hasScripts ? 'properties.neverRun' : 'properties.noneFound'),
    tags: t(isTagged ? 'protect.yes' : 'protect.no'),
  };
  return Object.entries(values).map(([key, value]) => [t(`properties.content.${key}`), value]);
}

/**
 * Says in a few words what a file has besides its pages.
 *
 * @param {Translate} t Gives the words.
 * @param {import('../../services/pdf/contents.js').Contents} contents What was found.
 * @param {boolean | null} isSigned Whether it has a digital signature.
 * @returns {string} For example `Form, 2 attachments`.
 */
export function writeContents(t, contents, isSigned) {
  const { fields, hasXfa, attachments, layers, hasScripts } = contents;
  const parts = [
    (fields > 0 || hasXfa) && t('properties.short.form'),
    attachments > 0 && t('properties.short.attachments', { count: attachments }),
    layers > 0 && t('properties.short.layers', { count: layers }),
    isSigned && t('properties.short.signature'),
    hasScripts && t('properties.short.scripts'),
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : t('properties.nothing');
}
