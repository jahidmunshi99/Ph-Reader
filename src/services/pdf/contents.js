/**
 * @file Finds what a document has besides text and pictures: a form, attached files, layers, scripts
 * and tags. Nothing of it is opened or run.
 */
import { baseOf } from './arranged.js';
import { getLayerConfig, hasXfaForm, listAttachments, listLayers } from './extras.js';

/**
 * @typedef {object} Contents
 * @property {number} fields How many fields its form has.
 * @property {boolean} hasXfa Whether it has an XFA form, which can only be looked at.
 * @property {number} attachments How many files are attached.
 * @property {number} layers How many layers it has.
 * @property {boolean} hasScripts Whether the document or its form has scripts.
 * @property {boolean} isTagged Whether it is tagged, which tells screen readers the order of the text.
 */

/**
 * Reads them from the document as it was opened.
 *
 * @param {import('./engine.js').Pdf} pdf The document.
 * @returns {Promise<Contents>} What was found.
 */
export async function readContents(pdf) {
  const base = baseOf(pdf);
  const [fields, hasXfa, attachments, config, hasScripts, marks] = await Promise.all([
    base.getFieldObjects(),
    hasXfaForm(base),
    listAttachments(base),
    getLayerConfig(base),
    base.hasJSActions(),
    base.getMarkInfo(),
  ]);
  return {
    fields: fields?.size ?? 0,
    hasXfa,
    attachments: attachments.length,
    layers: listLayers(config).filter(({ id }) => id !== null).length,
    hasScripts,
    isTagged: Boolean(marks?.Marked),
  };
}
