/**
 * @file Says roughly how hard a password is to guess. It works without a network and without a long
 * list of words, so it is a hint and no promise.
 */

/** Kinds of letters and how many there are. Letters of other scripts count like a small alphabet. */
const KINDS = /** @type {const} */ ([
  [/[a-z]/, 26],
  [/[A-Z]/, 26],
  [/\d/, 10],
  [/[^\p{L}\p{M}\p{N}]/u, 32],
  [/[^\P{L}a-zA-Z]|\p{M}/u, 40],
]);

/** What many people use. Such a part counts like one letter. */
const COMMON =
  /passw[o0]rd|qwerty|azerty|letmein|welcome|admin|iloveyou|dragon|monkey|football|secret/gi;

/**
 * Rates a password.
 *
 * @param {string} password The password.
 * @returns {1 | 2 | 3 | 4} Weak, fair, strong or very strong.
 */
export function passwordStrength(password) {
  const pool = KINDS.reduce((sum, [kind, size]) => sum + (kind.test(password) ? size : 0), 0);
  const letters = [...password.replace(COMMON, 'x')];
  // Letters that repeat or continue the one before, such as "aaa" or "1234", add almost nothing.
  const count = letters.filter((letter, index) => {
    const before = letters[index - 1]?.codePointAt(0) ?? -9;
    return Math.abs((letter.codePointAt(0) ?? 0) - before) > 1;
  }).length;
  const bits = count * Math.log2(pool || 1);
  if ([...password].length < 8 || bits < 36) return 1;
  if (bits < 56) return 2;
  return bits < 80 ? 3 : 4;
}
