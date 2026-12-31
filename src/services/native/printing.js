/**
 * @file The printers of this computer, and a job that gets one drawn sheet after the other. Only Windows
 * prints this way; on macOS only the paper of its print window is chosen here.
 */
import * as v from 'valibot';
import { callNative } from './call.js';

const size = v.pipe(v.number(), v.finite(), v.minValue(0));
const sidesSchema = v.picklist(['one', 'longEdge', 'shortEdge']);

const printersSchema = v.array(
  v.object({
    name: v.string(),
    isDefault: v.boolean(),
    state: v.picklist(['ready', 'offline', 'paused', 'needsHelp']),
  }),
);

const abilitiesSchema = v.object({
  papers: v.array(v.object({ id: v.number(), name: v.string(), width: size, height: size })),
  paper: v.number(),
  margins: v.object({ left: size, top: size, right: size, bottom: size }),
  hasBothSides: v.boolean(),
  sides: sidesSchema,
  mostCopies: v.pipe(v.number(), v.integer(), v.minValue(1)),
});

const paperSchema = v.nullable(v.object({ width: size, height: size }));

/**
 * @typedef {v.InferOutput<typeof printersSchema>[number]} Printer A printer and whether it can work.
 * @typedef {v.InferOutput<typeof abilitiesSchema>} Abilities What a printer can do. Sizes are in
 *   points and for upright paper. `margins` belong to `paper`, and `sides` is what is usual for it.
 *   `mostCopies` is how many it makes on its own, set after set.
 * @typedef {v.InferOutput<typeof sidesSchema>} Sides Which sides of the paper are used.
 *
 * @typedef {object} Ticket How a document is printed.
 * @property {string} printer Name of the printer.
 * @property {number} paper Number of the paper in {@link Abilities}.
 * @property {number} copies How many the printer makes on its own.
 * @property {Sides} sides Which sides are used.
 * @property {boolean} isGray Whether only black is used.
 * @property {string} title What the list of the printer shows.
 */

/**
 * Lists the printers.
 *
 * @returns {Promise<Printer[]>} All of them; empty when none is set up.
 * @throws {import('./call.js').NativeError} `PRINTER_FAILED` when the system does not answer.
 */
export function listPrinters() {
  return callNative('list_printers', {}, printersSchema);
}

/**
 * Asks what a printer can do. One in the network can take some seconds.
 *
 * @param {string} printer Its name.
 * @param {number | null} paper The paper to know the margins of, or null for the usual one.
 * @returns {Promise<Abilities>} What it can do.
 * @throws {import('./call.js').NativeError} `PRINTER_FAILED` when it is gone or does not answer.
 */
export function describePrinter(printer, paper) {
  return callNative('describe_printer', { printer, paper }, abilitiesSchema);
}

/**
 * Begins to print. A job that has not ended is thrown away.
 *
 * @param {Ticket} ticket How.
 * @returns {Promise<number | null>} The number of the job, or null when the person cancelled a question
 *   of the printer, such as where to save a PDF.
 * @throws {import('./call.js').NativeError} `PRINTER_FAILED` when the printer does not take it.
 */
export function startPrinting(ticket) {
  return callNative('start_printing', { ticket }, v.nullable(v.number()));
}

/**
 * Prints one side of paper, drawn from edge to edge.
 *
 * @param {number} job The job.
 * @param {{ width: number, height: number, isTurned: boolean, pixels: Uint8Array }} sheet Its size in
 *   pixels, whether the paper lies on its side, and four bytes for each pixel.
 * @returns {Promise<null>} Resolves when the printer has it.
 * @throws {import('./call.js').NativeError} `PRINTER_FAILED` when the printer does not take it.
 */
export function printSheet(job, { pixels, ...about }) {
  return callNative('print_sheet', pixels, v.null(), { sheet: JSON.stringify({ job, ...about }) });
}

/**
 * Ends a job.
 *
 * @param {number} job The job.
 * @param {boolean} isStopped Throws it away instead.
 * @returns {Promise<null>} Resolves when the printer has everything.
 * @throws {import('./call.js').NativeError} `PRINTER_FAILED` when the printer does not take it.
 */
export function endPrinting(job, isStopped) {
  return callNative('end_printing', { job, isStopped }, v.null());
}

/**
 * Opens the settings of Windows where printers are added.
 *
 * @returns {Promise<null>} Resolves when they open.
 * @throws {import('./call.js').NativeError} When they do not.
 */
export function openPrinterSettings() {
  return callNative('open_printer_settings', {}, v.null());
}

/**
 * Chooses the paper that the print window of macOS begins with, and tells which it has.
 *
 * @param {{ width: number, height: number } | null} paper Its size in points as the pages lie on it, or
 *   null to change nothing.
 * @returns {Promise<{ width: number, height: number } | null>} The paper, upright; null on other
 *   systems.
 * @throws {import('./call.js').NativeError} When the size is wrong.
 */
export function windowPaper(paper) {
  return callNative('window_paper', { paper }, paperSchema);
}
