/**
 * @file The licences of everything that ships with the app, as one text. Also used by
 * `scripts/make-licences.js`, so it imports nothing.
 */

/**
 * @typedef {object} LicenceEntry
 * @property {string} id Name of the package.
 * @property {string} name Name that is shown.
 * @property {string} version Its version, or nothing.
 * @property {string} licence SPDX expression, or a few words.
 * @property {string} source Where its source code is.
 * @property {number[]} texts Its licences and notices, as places in the list of texts.
 *
 * @typedef {{ components: LicenceEntry[], texts: string[] }} Licences
 */

const LINE = '-'.repeat(72);

/**
 * Writes the texts of one component.
 *
 * @param {LicenceEntry} entry The component.
 * @param {string[]} texts All texts.
 * @returns {string} Its texts, with a line between them.
 */
export function textOf(entry, texts) {
  return entry.texts.map((at) => texts[at]).join(`\n\n${LINE}\n\n`);
}

/**
 * Writes all components with their texts.
 *
 * @param {Licences} licences The content of `licences.json`.
 * @returns {string} The text, for a file.
 */
export function toText({ components, texts }) {
  const parts = components.map((entry) =>
    [
      `${entry.name} ${entry.version}`.trim(),
      `Licence: ${entry.licence}`,
      `Source: ${entry.source}`,
      '',
      textOf(entry, texts),
    ].join('\n'),
  );
  return `${parts.join(`\n\n${'='.repeat(72)}\n\n`)}\n`;
}
