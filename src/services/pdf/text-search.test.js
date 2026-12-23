/**
 * @file Tests of finding words in the text of a page.
 */
import { describe, expect, test } from 'vitest';
import { findOnPage, joinItems, toPattern } from './text-search.js';

/**
 * Searches lines of text.
 *
 * @param {string[]} lines The lines, one piece each.
 * @param {string} query What to find.
 * @param {Partial<import('./text-search.js').Options>} [options] How.
 * @returns {import('./text-search.js').Match[]} The matches.
 */
function search(lines, query, options = {}) {
  const all = { isExact: false, isWholeWord: false, ...options };
  const pattern = toPattern(query, all);
  const text = joinItems(lines.map((str) => ({ str, hasEOL: true })));
  return pattern ? findOnPage(text, 1, pattern, all.isExact) : [];
}
const words = (/** @type {Parameters<typeof search>} */ ...given) =>
  search(...given).map((match) => match.words);

describe('findOnPage', () => {
  test('ignores capital letters and accents unless told otherwise', () => {
    const lines = ['Café and CAFE and cafés'];
    expect(words(lines, 'cafe')).toEqual(['Café', 'CAFE', 'café']);
    expect(words(lines, 'Café', { isExact: true })).toEqual(['Café']);
    expect(words(lines, 'cafe', { isWholeWord: true })).toEqual(['Café', 'CAFE']);
  });

  test('finds words over the end of a line, also divided ones', () => {
    const [match] = search(['the ground', 'water level'], 'ground water');
    expect(match).toMatchObject({
      from: { item: 0, offset: 4 },
      to: { item: 1, offset: 4 },
      before: 'the ',
      words: 'ground water',
    });
    expect(words(['ground-', 'water'], 'groundwater')).toEqual(['ground- water']);
    expect(words(['well-', 'known, well-known'], 'well-known')).toHaveLength(2);
    expect(words(['東京', '都'], '東京都')).toHaveLength(1);
  });

  test('sees through ligatures, quotes, spaces and invisible signs', () => {
    expect(words(['The ﬁrst  “ofﬁce”'], 'first "office"')).toEqual(['ﬁrst “ofﬁce”']);
    expect(words(['co\u00adoperate'], 'cooperate')).toHaveLength(1);
    expect(words(['a+b (c) \\ [d] $1'], 'b (c) \\ [d] $1')).toHaveLength(1);
    expect(words(['1 - 2'], '-')).toEqual(['-']);
  });

  test('finds Bengali, however its vowels are stored', () => {
    expect(words(['আমার সোনার বাংলা'], 'সোনার')).toEqual(['সোনার']);
    expect(words(['আমার স\u09cbনার বাংলা'], 'স\u09c7\u09beনার')).toHaveLength(1);
    expect(words(['বাংলাদেশ বাংলা'], 'বাংলা', { isWholeWord: true })).toHaveLength(1);
  });

  test('shows whole words around a match', () => {
    const line = `${'before '.repeat(20)}arsenic${' after'.repeat(20)}`;
    const [match] = search([line], 'arsenic');
    expect(match?.before).toMatch(/^…(before )+$/);
    expect(match?.after).toMatch(/^( after)+…$/);
  });

  test('looks for nothing when nothing is typed', () => {
    expect(toPattern('  ', { isExact: false, isWholeWord: false })).toBeNull();
  });
});
