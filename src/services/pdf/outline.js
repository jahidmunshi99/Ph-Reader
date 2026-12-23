/**
 * @file The headings of a document (its outline) and the pages that belong to each of them.
 */

/**
 * @typedef {Awaited<ReturnType<import('./engine.js').Pdf['getOutline']>>[number]} Item
 * @typedef {any[]} Destination A place on a page as the document writes it; the viewer understands it.
 *
 * @typedef {object} Heading
 * @property {string} title Its words; can be empty.
 * @property {number | null} page Page it is on, from 1, or null when it leads nowhere in the document.
 * @property {Destination | null} destination The exact place.
 * @property {Heading[]} children Headings below it.
 *
 * @typedef {object} Section A heading with its pages.
 * @property {string} id Its position in the tree, such as `2.0`. The same in every reading.
 * @property {string} title Its words.
 * @property {number} level 1 for the main headings.
 * @property {string | null} parent Id of the section around it.
 * @property {boolean} isBeginning True for the pages before the first heading.
 * @property {number | null} from First page.
 * @property {number | null} to Last page.
 * @property {number | null} ownTo Last page before the first section inside, or null without own pages.
 * @property {Destination | null} destination The exact place.
 * @property {Section[]} children Sections inside.
 */

/** @type {WeakMap<import('./engine.js').Pdf, Promise<Heading[]>>} */
const known = new WeakMap();

/**
 * Reads the headings. The answer is kept as long as the document.
 *
 * @param {import('./engine.js').Pdf} pdf The document.
 * @returns {Promise<Heading[]>} The main headings; empty when there are none.
 */
export function readHeadings(pdf) {
  const headings = known.get(pdf) ?? findHeadings(pdf);
  known.set(pdf, headings);
  return headings;
}

/**
 * @param {import('./engine.js').Pdf} pdf The document.
 * @returns {Promise<Heading[]>} The main headings.
 */
async function findHeadings(pdf) {
  const placeOf = async (/** @type {Item['dest']} */ dest) => {
    try {
      const destination = typeof dest === 'string' ? await pdf.getDestination(dest) : dest;
      const target = destination?.[0];
      if (target === undefined || target === null) return null;
      const page = (typeof target === 'number' ? target : await pdf.getPageIndex(target)) + 1;
      return page <= pdf.numPages ? { page, destination } : null;
    } catch {
      // A heading that points to a page that is gone. The others still work.
      return null;
    }
  };
  /**
   * @param {Item[]} items Entries of one level.
   * @returns {Promise<Heading[]>} The headings.
   */
  const read = (items) =>
    Promise.all(
      items.map(async ({ title, dest, items: inner }) => {
        const [place, children] = await Promise.all([placeOf(dest), read(inner)]);
        const { page = null, destination = null } = place ?? {};
        return { title: title.trim(), page, destination, children };
      }),
    );
  return read((await pdf.getOutline()) ?? []);
}

/**
 * Works out which pages belong to which heading. A section ends before the page of the next heading
 * of its level or above, but always has the page it starts on.
 *
 * @param {Heading[]} headings The main headings.
 * @param {number} pageCount Pages of the document.
 * @returns {Section[]} The main sections, with one for the pages before the first heading.
 */
export function toSections(headings, pageCount) {
  /**
   * @param {Heading[]} siblings Headings of one level.
   * @param {number} end Last page of what is around them.
   * @param {Section | null} parent The section around them.
   * @returns {Section[]} Their sections.
   */
  const convert = (siblings, end, parent) => {
    const starts = siblings.map(firstPage);
    return siblings.map(({ title, destination, children }, index) => {
      const from = starts[index] ?? null;
      const next = starts.slice(index + 1).find((start) => start !== null) ?? end + 1;
      const to = from && Math.max(from, next - 1);
      /** @type {Section} */
      const section = {
        id: parent ? `${parent.id}.${index}` : String(index),
        title,
        level: (parent?.level ?? 0) + 1,
        parent: parent?.id ?? null,
        isBeginning: false,
        from,
        to,
        ownTo: to,
        destination,
        children: [],
      };
      section.children = convert(children, to ?? end, section);
      const inner = section.children.find((child) => child.from !== null)?.from;
      if (from && inner) section.ownTo = inner > from ? inner - 1 : null;
      return section;
    });
  };
  const sections = convert(headings, pageCount, null);
  const first = sections.find(({ from }) => from !== null)?.from ?? 1;
  if (first === 1) return sections;
  /** @type {Section} */
  const beginning = {
    id: 'beginning',
    title: '',
    level: 1,
    parent: null,
    isBeginning: true,
    from: 1,
    to: first - 1,
    ownTo: first - 1,
    destination: null,
    children: [],
  };
  return [beginning, ...sections];
}

/**
 * @param {Heading} heading A heading.
 * @returns {number | null} Its page, or the page of the first one inside that has one.
 */
function firstPage({ page, children }) {
  if (page) return page;
  for (const child of children) {
    const inner = firstPage(child);
    if (inner) return inner;
  }
  return null;
}

/**
 * Lists all sections in reading order.
 *
 * @param {Section[]} sections The main sections.
 * @returns {Section[]} Every section, each before the ones inside it.
 */
export function flatten(sections) {
  return sections.flatMap((section) => [section, ...flatten(section.children)]);
}

/**
 * Finds the section a page is in: the last heading that begins on it or before.
 *
 * @param {Section[]} all Every section in reading order.
 * @param {number} page A page.
 * @returns {Section | null} The section, or null without headings.
 */
export function sectionAt(all, page) {
  /** @type {Section | null} */
  let found = null;
  for (const section of all) {
    if (section.from === null || section.from > page || (section.to ?? 0) < page) continue;
    // Several headings can begin on one page. The first one is what a reader sees at its top.
    if (!found || section.from > (found.from ?? 0) || section.parent === found.id) found = section;
  }
  return found;
}
