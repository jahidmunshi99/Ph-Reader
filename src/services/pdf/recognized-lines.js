/**
 * @file Works with recognized lines: how sure they are, where they are on the page, and how they are
 * written as plain text. Without PDF.js, so that it can be tested alone.
 */

/**
 * @typedef {import('../native/recognition.js').Line} Line
 */

/**
 * Adds up how sure the letters are.
 *
 * @param {Line[]} lines The lines.
 * @returns {{ sum: number, letters: number }} Confidence of each letter together, and the letters.
 */
function weigh(lines) {
  let sum = 0;
  let letters = 0;
  for (const { text, confidence } of lines.flatMap(({ words }) => words)) {
    sum += confidence * text.length;
    letters += text.length;
  }
  return { sum, letters };
}

/**
 * Tells how sure the text of a page is.
 *
 * @param {Line[]} lines Its lines.
 * @returns {number | null} From 0 to 100, or null when there is no text.
 */
export function confidenceOf(lines) {
  const { sum, letters } = weigh(lines);
  return letters > 0 ? Math.round(sum / letters) : null;
}

/**
 * Chooses the result with more letters that are sure. A short result can be sure only because half
 * of the page is missing, so the average is not enough.
 *
 * @param {Line[]} first One result.
 * @param {Line[]} second Another one of the same page.
 * @returns {Line[]} The better one.
 */
export function chooseBetter(first, second) {
  return weigh(second).sum > weigh(first).sum ? second : first;
}

/**
 * Changes places on a picture to places on the page.
 *
 * @param {Line[]} lines The lines, in pixels.
 * @param {(x: number, y: number) => [number, number]} toPage Finds a pixel on the page.
 * @returns {Line[]} The lines, in the units of the page.
 */
export function placeLines(lines, toPage) {
  const [ax, ay] = toPage(0, 0);
  const [bx, by] = toPage(1, 0);
  const unit = Math.hypot(bx - ax, by - ay);
  return lines.map((line) => ({
    ...line,
    start: toPage(...line.start),
    end: toPage(...line.end),
    height: line.height * unit,
  }));
}

/**
 * Writes the text of pages as a file: a line for each line, an empty one before each paragraph and
 * two before each page.
 *
 * @param {Line[][]} pages The lines of each page.
 * @returns {string} The text.
 */
export function toPlainText(pages) {
  const texts = pages
    .filter((lines) => lines.length > 0)
    .map((lines) =>
      lines
        .map(({ words, isFirst }, index) => {
          const text = words.map((word) => word.text).join(' ');
          return isFirst && index > 0 ? `\n${text}` : text;
        })
        .join('\n'),
    );
  return texts.length > 0 ? `${texts.join('\n\n\n')}\n` : '';
}
