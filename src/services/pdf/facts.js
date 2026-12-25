/**
 * @file Reads what a document says about itself: title, author, subject, keywords, times and programs.
 */

/**
 * @typedef {object} Facts Words are empty when the document does not have them.
 * @property {string} title Its title.
 * @property {string} author Who wrote it.
 * @property {string} subject What it is about.
 * @property {string} keywords Words to find it by.
 * @property {string} creator The program it was written with.
 * @property {string} producer The program that made the PDF.
 * @property {string} created When it was made, as a date of PDF.
 * @property {string} changed When it was changed last, as a date of PDF.
 * @property {string} version The version of PDF.
 * @property {string | null} packet The packet of XML that says the same (XMP), when there is one.
 */

/**
 * Reads the facts. Words that are only in the packet of XML are taken from there.
 *
 * @param {import('./engine.js').Pdf} pdf The document.
 * @returns {Promise<Facts>} The facts.
 */
export async function readFacts(pdf) {
  const { info, metadata } = await pdf.getMetadata();
  const found = /** @type {Record<string, unknown>} */ (info);
  const word = (/** @type {string} */ key) => {
    const value = found[key];
    return typeof value === 'string' ? value.trim() : '';
  };
  // Its type says less than there is: PDF.js gives lists as arrays.
  const packet = /** @type {{ get: (name: string) => unknown, getRaw: () => unknown } | null} */ (
    metadata
  );
  const either = (/** @type {string} */ key, /** @type {string} */ name) => {
    const value = word(key) || packet?.get(name);
    return Array.isArray(value) ? value.join(', ') : typeof value === 'string' ? value : '';
  };
  const raw = packet?.getRaw();
  return {
    title: either('Title', 'dc:title'),
    author: either('Author', 'dc:creator'),
    subject: either('Subject', 'dc:description'),
    keywords: either('Keywords', 'pdf:keywords'),
    creator: word('Creator'),
    producer: word('Producer'),
    created: word('CreationDate'),
    changed: word('ModDate'),
    version: word('PDFFormatVersion'),
    packet: typeof raw === 'string' ? raw : null,
  };
}

/**
 * Changes a date of PDF into the usual form.
 *
 * @param {string} date For example `D:20261102101400+06'00'`.
 * @returns {string} For example `2026-11-02T10:14:00+06:00`, or empty when it is not a date.
 */
export function iso(date) {
  const parts = /^D:(\d{4})(\d\d)?(\d\d)?(\d\d)?(\d\d)?(\d\d)?(?:([+-])(\d\d)'?(\d\d)?)?/.exec(
    date,
  );
  if (!parts) return '';
  const [, year, month = '01', day = '01', hour = '00', minute = '00', second = '00'] = parts;
  const [sign, hours, minutes = '00'] = parts.slice(7);
  const zone = sign ? `${sign}${hours}:${minutes}` : 'Z';
  return `${year}-${month}-${day}T${hour}:${minute}:${second}${zone}`;
}
