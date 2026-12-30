/**
 * @file What a document carries besides its pages: attached files and layers.
 */
import { baseOf } from './arranged.js';

/**
 * @typedef {import('./engine.js').Pdf} Pdf
 *
 * @typedef {object} Attachment
 * @property {string} id For reading its content.
 * @property {string} name File name, chosen by the document and not to be trusted.
 * @property {string} description Words about it; can be empty.
 *
 * @typedef {Awaited<ReturnType<Pdf['getOptionalContentConfig']>>} LayerConfig
 *
 * @typedef {object} Layer
 * @property {string | null} id For showing and hiding, or null for a title above others.
 * @property {string} name Its name.
 * @property {number} level 1 for the outermost.
 */

/**
 * Tells if a document holds an XFA form. PDF.js shows only the plain pages that come with it, which
 * often say no more than "Please wait".
 *
 * @param {Pdf} pdf The document.
 * @returns {Promise<boolean>} True for XFA forms.
 */
export async function hasXfaForm(pdf) {
  const { info } = await pdf.getMetadata();
  return Boolean(/** @type {{ IsXFAPresent?: boolean }} */ (info).IsXFAPresent);
}

/**
 * Lists the attached files without reading them.
 *
 * @param {Pdf} pdf The document.
 * @returns {Promise<Attachment[]>} The files.
 */
export async function listAttachments(pdf) {
  const found = (await pdf.getAttachments()) ?? new Map();
  return [...found].map(([id, { filename, description }]) => ({
    id,
    name: filename,
    description: description ?? '',
  }));
}

/**
 * Reads an attached file.
 *
 * @param {Pdf} pdf The document.
 * @param {string} id The file.
 * @returns {Promise<Uint8Array>} Its content.
 * @throws {Error} When the document does not hold it.
 */
export async function readAttachment(pdf, id) {
  const content = /** @type {unknown} */ (await pdf.getAttachmentContent(id));
  if (content instanceof Uint8Array) return content;
  throw new Error('the attachment has no content');
}

/**
 * Measures the attached files. PDF.js knows the size of one only after reading it, so do not call it
 * for very large documents.
 *
 * @param {Pdf} pdf The document.
 * @returns {Promise<Map<string, number>>} The bytes of each file that can be read.
 */
export async function measureAttachments(pdf) {
  /** @type {Map<string, number>} */
  const sizes = new Map();
  // One after the other, so that only one is in memory.
  for (const { id } of await listAttachments(pdf)) {
    const size = await readAttachment(pdf, id).then(
      (content) => content.length,
      () => null,
    );
    if (size !== null) sizes.set(id, size);
  }
  return sizes;
}

/** @type {WeakMap<Pdf, Promise<LayerConfig>>} */
const configs = new WeakMap();

/**
 * Gives which layers are shown. It is the same object as long as the document is open, so a choice
 * lasts when the document is not on the screen for a while.
 *
 * @param {Pdf} pdf The document.
 * @returns {Promise<LayerConfig>} The layers for the viewer.
 */
export function getLayerConfig(pdf) {
  const base = baseOf(pdf);
  const config = configs.get(base) ?? base.getOptionalContentConfig();
  configs.set(base, config);
  return config;
}

/**
 * Gives which layers are printed: what the document says for paper, and what the person has shown or
 * hidden here.
 *
 * @param {Pdf} pdf The document.
 * @returns {Promise<LayerConfig>} The layers for printing.
 */
export async function getPrintLayers(pdf) {
  const [chosen, first, printed] = await Promise.all([
    getLayerConfig(pdf),
    pdf.getOptionalContentConfig(),
    pdf.getOptionalContentConfig({ intent: 'print' }),
  ]);
  for (const [id, { visible }] of chosen) {
    if (visible !== first.getGroup(id)?.visible) printed.setVisibility(id, visible);
  }
  return printed;
}

/**
 * Lists the layers in the order the document wants.
 *
 * @param {LayerConfig} config The layers.
 * @returns {Layer[]} The layers and titles.
 */
export function listLayers(config) {
  /**
   * @param {(string | { name: string | null, order: any[] })[]} order One level.
   * @param {number} level How deep it is.
   * @returns {Layer[]} The layers.
   */
  const read = (order, level) =>
    order.flatMap((item) => {
      if (typeof item === 'string') {
        const group = config.getGroup(item);
        return group ? [{ id: item, name: group.name ?? '', level }] : [];
      }
      const title = item.name ? [{ id: null, name: item.name, level }] : [];
      return [...title, ...read(item.order, level + 1)];
    });
  return read(config.getOrder() ?? [], 1);
}
