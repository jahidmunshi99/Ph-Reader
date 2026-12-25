/**
 * @file Sizes of paper: the usual ones, for when no printer tells its own, and how they are called.
 */

/** @typedef {{ id: string, name: string, width: number, height: number }} Paper In points, upright. */

const POINTS_PER_MM = 72 / 25.4;

const mm = (
  /** @type {string} */ name,
  /** @type {number} */ width,
  /** @type {number} */ height,
) => ({
  id: name,
  name,
  width: width * POINTS_PER_MM,
  height: height * POINTS_PER_MM,
});

/** @type {readonly Paper[]} */
export const USUAL_PAPERS = [
  mm('A4', 210, 297),
  mm('A3', 297, 420),
  mm('A5', 148, 210),
  mm('B5', 176, 250),
  { id: 'Letter', name: 'Letter', width: 612, height: 792 },
  { id: 'Legal', name: 'Legal', width: 612, height: 1008 },
  { id: 'Tabloid', name: 'Tabloid', width: 792, height: 1224 },
];

/** Countries where Letter is the usual paper. */
const LETTER_COUNTRIES = ['US', 'CA', 'MX', 'CL', 'CO', 'CR', 'GT', 'PA', 'PH', 'VE'];

/** How far two sizes may be apart in points and still be the same. */
const SAME = 3;

/**
 * Guesses the usual paper of a country.
 *
 * @param {string} language The language of the system with its country, such as `en-US`.
 * @returns {string} Its `id` in {@link USUAL_PAPERS}.
 */
export function usualPaper(language) {
  return LETTER_COUNTRIES.includes(new Intl.Locale(language).region ?? '') ? 'Letter' : 'A4';
}

/**
 * Finds a paper by its size.
 *
 * @param {{ width: number, height: number }} size In points, upright.
 * @returns {Paper | undefined} One of {@link USUAL_PAPERS}, if it is one.
 */
export function paperOfSize({ width, height }) {
  return USUAL_PAPERS.find(
    (paper) => Math.abs(paper.width - width) < SAME && Math.abs(paper.height - height) < SAME,
  );
}

/**
 * Writes the name of a paper and how large it is.
 *
 * @param {Omit<Paper, 'id'>} paper The paper.
 * @returns {string} Such as `A4 · 210 × 297 mm`. Some drivers write the size into the name already.
 */
export function paperLabel({ name, width, height }) {
  if (/\d\s*(mm|cm|in|"|'')?\s*[x×]\s*\d/i.test(name)) return name;
  const inMm = (/** @type {number} */ points) => Math.round(points / POINTS_PER_MM);
  return `${name} · ${inMm(width)} × ${inMm(height)} mm`;
}
