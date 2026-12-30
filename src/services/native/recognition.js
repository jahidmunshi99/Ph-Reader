/**
 * @file Recognizes the text on a picture of a page, and saves it. All of it happens on this computer.
 */
import * as v from 'valibot';
import { callNative } from './call.js';
import { savedSchema, writtenSchema } from './conversion.js';

/** The languages that the app brings along. */
export const LANGUAGES = /** @type {const} */ (['english', 'bengali']);

const pointSchema = v.tuple([v.number(), v.number()]);

const linesSchema = v.array(
  v.object({
    start: pointSchema,
    end: pointSchema,
    height: v.number(),
    isFirst: v.boolean(),
    words: v.array(
      v.object({ text: v.string(), from: v.number(), to: v.number(), confidence: v.number() }),
    ),
  }),
);

/**
 * @typedef {v.InferOutput<typeof linesSchema>[number]} Line A line of words. Its lower edge goes from
 *   `start` to `end`, and `from` and `to` of a word are parts of that, from 0 to 1. `isFirst` tells
 *   that a paragraph begins with it, and `confidence` how sure a word is, from 0 to 100.
 *
 * @typedef {(typeof LANGUAGES)[number]} Language A language that the app brings along.
 * @typedef {'fast' | 'best'} Data The small language data, or the most exact one.
 *
 * @typedef {object} PagePicture A page as shades of grey.
 * @property {number} width In pixels.
 * @property {number} height In pixels.
 * @property {number} dpi Pixels for each inch of the page.
 * @property {Uint8Array} pixels One byte for each pixel, from the upper left corner.
 *
 * @typedef {object} PageText Recognized text for a page.
 * @property {number} page The page of the new file, from 1.
 * @property {(Pick<Line, 'start' | 'end' | 'height'> & { words: { text: string, from: number, to: number }[] })[]} lines
 *   Its lines, in the units of the page.
 */

/**
 * Finds the lines of text on a picture of a page.
 *
 * @param {PagePicture} picture The page.
 * @param {readonly Language[]} languages Its languages, the main one first.
 * @param {Data} data Which language data.
 * @returns {Promise<Line[]>} The lines in the order in which they are read, in pixels from the upper
 *   left corner; none when there is no text.
 * @throws {import('./call.js').NativeError} `ENGINE_FAILED` when the page took too long or the program
 *   for it did not work.
 */
export function recognizePage({ pixels, ...about }, languages, data) {
  const page = JSON.stringify({ ...about, languages, data });
  return callNative('recognize_page', pixels, linesSchema, { page });
}

/**
 * Asks where to save, writes the document there with recognized text on its pages and opens the new
 * file. The document itself stays as it is.
 *
 * @param {import('./marks.js').Source} source The document with its changes.
 * @param {PageText[]} texts The text.
 * @param {string} name Suggested name.
 * @returns {Promise<import('./conversion.js').Written>} The new file, or no file when the person
 *   cancels.
 * @throws {import('./call.js').NativeError} `PDF_NOT_EDITABLE`, `ENGINE_FAILED`, `OUTPUT_NOT_VALID`
 *   or `FILE_NOT_SAVED`. There is no new file then.
 */
export function saveRecognized(source, texts, name) {
  return callNative('save_recognized', { source, texts, name }, writtenSchema);
}

/**
 * Asks where to save and writes a text there.
 *
 * @param {number} id The document whose folder is shown first.
 * @param {string} name Suggested name.
 * @param {string} text The text.
 * @returns {Promise<import('./conversion.js').Saved | null>} The new file, or null when the person
 *   cancels.
 * @throws {import('./call.js').NativeError} `FILE_NOT_SAVED` when it cannot be written.
 */
export function saveText(id, name, text) {
  return callNative('save_text', { id, name, text }, v.nullable(savedSchema));
}
