/**
 * @file The colours in the app are the approved ones, and their contrast is what the design system
 * promises.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const THEMES = /** @type {const} */ (['light', 'dark', 'high-contrast']);
const css = readFileSync('src/styles/tokens.css', 'utf8');
const design = readFileSync('docs/design/DESIGN_SYSTEM.md', 'utf8');

/**
 * Reads the colours of one theme from the style sheet.
 *
 * @param {string} theme Name in `data-theme`.
 * @returns {Record<string, string>} Colour by design name, for example `accent/base`.
 */
function readTheme(theme) {
  const block = css.split(`[data-theme='${theme}'] {`)[1]?.split('}')[0] ?? '';
  return Object.fromEntries(
    [...block.matchAll(/--([a-z]+)-([a-z-]+): (#[0-9a-f]{6});/g)].map((match) => [
      `${match[1]}/${match[2]}`,
      match[3] ?? '',
    ]),
  );
}

/**
 * Relative luminance as WCAG 2.2 defines it.
 *
 * @param {string} color `#rrggbb`.
 * @returns {number} From 0 for black to 1 for white.
 */
function luminance(color) {
  const channel = (/** @type {number} */ start) => {
    const value = Number.parseInt(color.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/**
 * Contrast of two colours.
 *
 * @param {string} one `#rrggbb`.
 * @param {string} two `#rrggbb`.
 * @returns {number} From 1 to 21.
 */
function contrast(one, two) {
  const [high = 0, low = 0] = [luminance(one), luminance(two)].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
}

describe.each(THEMES)('%s theme', (theme) => {
  const colors = readTheme(theme);
  const column = THEMES.indexOf(theme) + 2;

  it('has the approved colours', () => {
    const approved = [
      ...design.matchAll(/^\| `([a-z]+\/[a-z-]+)` \| `(#\w{6})` \| `(#\w{6})` \| `(#\w{6})` \|/gm),
    ].map((row) => [row[1], row[column]?.toLowerCase()]);
    expect(approved).toHaveLength(30);
    expect(colors).toMatchObject(Object.fromEntries(approved));
  });

  it('has the contrast the design system promises', () => {
    const pairs = [
      ...design.matchAll(/^\| `([a-z]+\/[a-z-]+)` \| `([a-z]+\/[a-z-]+)` \| ([\d.]+):1 \|/gm),
    ];
    expect(pairs).toHaveLength(50);
    for (const [, front = '', back = '', needed] of pairs) {
      const value = contrast(colors[front] ?? '', colors[back] ?? '');
      expect(value, `${front} on ${back}`).toBeGreaterThanOrEqual(Number(needed));
    }
  });
});
