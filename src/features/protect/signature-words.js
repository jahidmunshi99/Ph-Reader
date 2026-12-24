/**
 * @file Puts the answers about a signature into words. Each check has its own words and sign, and
 * nothing here says that a signature as a whole is good (S16).
 */

/**
 * @typedef {import('../../services/native/signatures.js').Signature} Signature
 * @typedef {import('../../services/native/signatures.js').Changed} Changed
 * @typedef {'good' | 'info' | 'open' | 'warning' | 'bad'} Tone `open` is for what is not known.
 * @typedef {import('i18next').TFunction} Translate
 *
 * @typedef {object} Check
 * @property {'integrity' | 'identity' | 'validity' | 'stamping' | 'changes'} id What was checked.
 * @property {Tone} tone How it looks.
 * @property {string} text What came of it.
 */

/** @type {Record<Signature['integrity'], Tone>} */
const INTEGRITY = {
  intact: 'good',
  weak: 'warning',
  broken: 'bad',
  partial: 'bad',
  unsupported: 'open',
};
/** @type {Record<Signature['identity'], Tone>} */
const IDENTITY = {
  trusted: 'good',
  trustedBefore: 'info',
  otherPurpose: 'warning',
  unknown: 'open',
};
/** @type {Record<Signature['validity'], Tone>} */
const VALIDITY = { valid: 'good', validNow: 'info', notValid: 'warning', unknown: 'open' };
/** @type {Record<Signature['stamping'], Tone>} */
const STAMPING = { none: 'info', trusted: 'good', unknown: 'open', broken: 'bad' };

/**
 * Writes a moment.
 *
 * @param {string} time In ISO 8601, or empty.
 * @param {string} language For example `en`.
 * @param {boolean} [isDay] Only the day.
 * @returns {string} For example `2 Nov 2026, 10:14`, or empty.
 */
export function writeTime(time, language, isDay = false) {
  const date = new Date(time);
  if (!time || Number.isNaN(date.getTime())) return '';
  // Days before months, and no question which is which.
  const options = /** @type {const} */ ({ day: 'numeric', month: 'short', year: 'numeric' });
  return new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : language, {
    ...options,
    ...(!isDay && { hour: '2-digit', minute: '2-digit' }),
  }).format(date);
}

/**
 * Tells if nothing is different that anybody can see.
 *
 * @param {Changed} changed The changes.
 * @returns {boolean} True when there is at most more proof for the signatures.
 */
export function isUnchanged(changed) {
  return partsOf(changed).length === 0;
}

/**
 * Lists the kinds of changes.
 *
 * @param {Changed} changed The changes.
 * @returns {[key: string, count: number][]} Keys in `signatures.change`.
 */
function partsOf({ pages, pageCount, properties, other, ...counts }) {
  const kinds = /** @type {const} */ (['added', 'edited', 'removed', 'fields', 'signatures']);
  /** @type {[string, number][]} */
  const all = [
    ...kinds.map((kind) => /** @type {[string, number]} */ ([kind, counts[kind]])),
    ['pages', pages.length],
    ['pageCount', pageCount ? pageCount[1] : 0],
    ['properties', Number(properties)],
    ['other', Number(other)],
  ];
  return all.filter(([, count]) => count > 0);
}

/**
 * Writes what was changed.
 *
 * @param {Changed | null} changed The changes, or null when they are not known.
 * @param {Translate} t Gives the words.
 * @param {string} language For example `en`.
 * @returns {string} For example `1 comment, 1 form field filled in`.
 */
export function writeChanges(changed, t, language) {
  if (!changed) return t('signatures.change.unknown');
  const parts = partsOf(changed).map(([key, count]) => t(`signatures.change.${key}`, { count }));
  if (parts.length > 0) return new Intl.ListFormat(language, { type: 'unit' }).format(parts);
  return t(changed.proofs ? 'signatures.change.proofs' : 'signatures.change.none');
}

/**
 * Gives the five checks of a signature.
 *
 * @param {Signature} signature The signature.
 * @param {number} revisions How many revisions the file has.
 * @param {Translate} t Gives the words.
 * @param {string} language For example `en`.
 * @returns {Check[]} The checks, always in the same order.
 */
export function checksOf(signature, revisions, t, language) {
  const { integrity, identity, validity, stamping, changed, isAgainst, root } = signature;
  const say = (/** @type {string} */ key, /** @type {Record<string, unknown>} */ about = {}) =>
    t(`signatures.${key}`, about);
  // Who signed means nothing when it is not this what they have signed.
  const isUseless = integrity === 'broken' || integrity === 'unsupported';
  const isOlder = signature.revision !== null && signature.revision < revisions - 1;
  const number = (signature.revision ?? 0) + 1;
  const time = writeTime(signature.time, language);
  const list = writeChanges(changed, t, language);
  return [
    {
      id: 'integrity',
      tone: INTEGRITY[integrity],
      text: say(
        integrity === 'intact' && isOlder ? 'integrity.intactRevision' : `integrity.${integrity}`,
        { number },
      ),
    },
    {
      id: 'identity',
      tone: isUseless ? 'open' : IDENTITY[identity],
      text: say(isUseless ? 'notChecked' : `identity.${identity}`, { root }),
    },
    {
      id: 'validity',
      tone: isUseless ? 'open' : VALIDITY[validity],
      text: say(
        isUseless
          ? 'notChecked'
          : validity === 'valid' && signature.isOver
            ? 'validity.validOver'
            : `validity.${validity}`,
      ),
    },
    {
      id: 'stamping',
      tone: STAMPING[stamping],
      text: say(`stamping.${stamping}`, { time, service: signature.timeService }),
    },
    {
      id: 'changes',
      tone: !changed ? 'open' : isAgainst ? 'bad' : isUnchanged(changed) ? 'good' : 'warning',
      text: isAgainst ? say('change.against', { list }) : list,
    },
  ];
}
