/**
 * @file Tests of the words about signatures.
 */
import { readFileSync } from 'node:fs';
import { createInstance } from 'i18next';
import { beforeAll, expect, test } from 'vitest';
import en from '../../locales/en/common.json';
import { checksOf, isUnchanged, writeChanges, writeTime } from './signature-words.js';

/** @typedef {import('../../services/native/signatures.js').Signature} Signature */

const answers = JSON.parse(readFileSync('tests/fixtures/signatures/answers.json', 'utf8'));
const i18n = createInstance();
const t = /** @type {import('i18next').TFunction} */ (
  /** @type {unknown} */ (
    (/** @type {string} */ key, /** @type {object} */ about) => i18n.t(key, { ...about })
  )
);
const nothing = {
  ...{ added: 0, edited: 0, removed: 0, fields: 0, signatures: 0, pages: [], pageCount: null },
  ...{ properties: false, proofs: false, other: false, places: [] },
};

beforeAll(async () => {
  await i18n.init({
    lng: 'en',
    resources: { en: { translation: en } },
    interpolation: { escapeValue: false },
  });
});

test('writes what was changed', () => {
  expect(writeChanges({ ...nothing, added: 1, fields: 2 }, t, 'en')).toBe(
    '1 comment added, 2 form fields changed',
  );
  expect(writeChanges(nothing, t, 'en')).toBe('None');
  expect(writeChanges(null, t, 'en')).toBe('Cannot be compared');
  expect(isUnchanged({ ...nothing, proofs: true })).toBe(true);
  expect(isUnchanged({ ...nothing, other: true })).toBe(false);
});

test('every answer has its own words, and an unknown one is never good', () => {
  /** @type {Signature} */
  const signature = answers.signed.signatures[0];
  /** @type {Record<string, readonly string[]>} */
  const kinds = {
    integrity: ['intact', 'weak', 'broken', 'partial', 'unsupported'],
    identity: ['trusted', 'trustedBefore', 'otherPurpose', 'unknown'],
    validity: ['valid', 'validNow', 'notValid', 'unknown'],
    stamping: ['none', 'trusted', 'unknown', 'broken'],
  };
  const good = new Set(['intact', 'trusted', 'valid']);
  for (const [id, values] of Object.entries(kinds)) {
    for (const value of values) {
      const checks = checksOf({ ...signature, [id]: value }, 1, t, 'en');
      const check = checks.find((item) => item.id === id);
      expect(check?.text, `${id} ${value}`).not.toContain('signatures.');
      expect(check?.tone === 'good', `${id} ${value}`).toBe(good.has(value));
    }
  }
  const unknown = checksOf({ ...signature, changed: null }, 1, t, 'en').at(-1);
  expect(unknown?.tone).toBe('open');
});

test('writes no time that is not one', () => {
  expect(writeTime('', 'en')).toBe('');
  expect(writeTime('soon', 'en')).toBe('');
  expect(writeTime('2026-11-02T04:14:00Z', 'en', true)).toBe('2 Nov 2026');
});
