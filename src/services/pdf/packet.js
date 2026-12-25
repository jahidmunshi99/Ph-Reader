/**
 * @file Changes the title, author, subject and keywords in the packet of XML (XMP) of a document.
 * Everything else in it stays, such as the sign that a file is made for archives.
 */

const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#';
const DC = 'http://purl.org/dc/elements/1.1/';
const PDF = 'http://ns.adobe.com/pdf/1.3/';
const XMP = 'http://ns.adobe.com/xap/1.0/';
const XML = 'http://www.w3.org/XML/1998/namespace';

/**
 * @typedef {object} Description Only what is different; empty words take the entry away.
 * @property {string} [title] The title.
 * @property {string} [author] Who wrote it.
 * @property {string} [subject] What it is about.
 * @property {string} [keywords] Words to find it by.
 */

/**
 * Changes a packet.
 *
 * @param {string} packet The packet as the document has it.
 * @param {Description} description What is different.
 * @param {string} at The time of the change in ISO 8601.
 * @returns {string | null} The new packet, or null when the old one cannot be read.
 */
export function describePacket(packet, { title, author, subject, keywords }, at) {
  const xml = new DOMParser().parseFromString(packet, 'application/xml');
  if (xml.getElementsByTagName('parsererror').length > 0) return null;
  const descriptions = [...xml.getElementsByTagNameNS(RDF, 'Description')].filter(
    ({ parentElement }) => parentElement?.namespaceURI === RDF && parentElement.localName === 'RDF',
  );
  const first = descriptions[0];
  if (!first) return null;

  /**
   * Replaces an entry, which can be an element or an attribute of any description.
   *
   * @param {string} space Its namespace.
   * @param {string} name Its name with the usual prefix.
   * @param {(entry: Element) => void} [fill] Fills in the new entry. Without it there is none.
   */
  const replace = (space, name, fill) => {
    const local = name.split(':')[1] ?? name;
    for (const description of descriptions) {
      description.removeAttributeNS(space, local);
      for (const child of [...description.children]) {
        if (child.namespaceURI === space && child.localName === local) child.remove();
      }
    }
    if (!fill) return;
    const entry = xml.createElementNS(space, name);
    fill(entry);
    first.append(entry);
  };
  /**
   * Makes a function that fills an entry with a list.
   *
   * @param {'Alt' | 'Seq' | 'Bag'} kind Texts in several languages, or a list with or without order.
   * @param {string[]} items The texts.
   * @returns {(entry: Element) => void} The function.
   */
  const list = (kind, items) => (entry) => {
    const around = xml.createElementNS(RDF, `rdf:${kind}`);
    for (const item of items) {
      const line = xml.createElementNS(RDF, 'rdf:li');
      if (kind === 'Alt') line.setAttributeNS(XML, 'xml:lang', 'x-default');
      line.textContent = item;
      around.append(line);
    }
    entry.append(around);
  };
  const words = (/** @type {string} */ text) => (/** @type {Element} */ entry) => {
    entry.textContent = text;
  };

  if (title !== undefined) replace(DC, 'dc:title', title ? list('Alt', [title]) : undefined);
  if (author !== undefined) replace(DC, 'dc:creator', author ? list('Seq', [author]) : undefined);
  if (subject !== undefined) {
    replace(DC, 'dc:description', subject ? list('Alt', [subject]) : undefined);
  }
  if (keywords !== undefined) {
    const each = keywords.split(/[,;]/).flatMap((word) => word.trim() || []);
    replace(PDF, 'pdf:Keywords', keywords ? words(keywords) : undefined);
    replace(DC, 'dc:subject', each.length > 0 ? list('Bag', each) : undefined);
  }
  // Both dates of a file must be the same, to the second.
  const time = at.replace(/\.\d+/, '');
  replace(XMP, 'xmp:ModifyDate', words(time));
  replace(XMP, 'xmp:MetadataDate', words(time));
  return new XMLSerializer().serializeToString(xml);
}
