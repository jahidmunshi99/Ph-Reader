/**
 * @file Prints on a printer of Windows: draws one side of paper after the other and sends it off, so
 * that a long document never is in memory as a whole.
 */
import { endPrinting, printSheet, startPrinting } from '../native/printing.js';
import { drawSheet, layOutPages } from './sheet-picture.js';

/**
 * @typedef {object} PrintJob
 * @property {readonly number[][]} sheets The pages of every side of paper.
 * @property {import('./layout.js').Arrangement} arrangement How they are put on paper.
 * @property {import('./sheet-picture.js').Content} content What is printed.
 * @property {number} dpi Pixels for each inch.
 * @property {import('../native/printing.js').Ticket} ticket How the printer works. `copies` is what
 *   the person wants.
 * @property {number} mostCopies How many copies the printer makes on its own.
 */

/** What the back of a last sheet gets, so that the next copy begins on a new one. */
const EMPTY = Object.freeze({ width: 1, height: 1, pixels: new Uint8Array(4).fill(255) });

/**
 * Prints.
 *
 * @param {import('../pdf/engine.js').Pdf} pdf The document with its changes.
 * @param {PrintJob} job What and how.
 * @param {object} options
 * @param {AbortSignal} options.signal Stops it. What the printer has begun can still come out.
 * @param {(count: number) => void} options.onSent Called with the number of sides sent so far, of all
 *   copies that are sent one by one.
 * @returns {Promise<boolean>} False when the person cancelled a question of the printer.
 * @throws {Error} When a page cannot be drawn, the printer fails, or the signal stopped it.
 */
export async function sendToPrinter(
  pdf,
  { sheets, arrangement, content, dpi, ticket, mostCopies },
  { signal, onSent },
) {
  const rounds = roundsOf(ticket.copies, mostCopies);
  const job = await startPrinting({ ...ticket, copies: rounds > 1 ? 1 : ticket.copies });
  if (job === null) return false;
  try {
    let sent = 0;
    for (let round = 1; round <= rounds; round++) {
      let isTurned = false;
      for (const pages of sheets) {
        signal.throwIfAborted();
        const layout = await layOutPages(pdf, pages, arrangement);
        ({ isTurned } = layout);
        const context = await drawSheet(pdf, pages, layout, content, dpi, signal);
        const { width, height } = context.canvas;
        const { data } = context.getImageData(0, 0, width, height);
        context.canvas.width = 0;
        const pixels = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
        signal.throwIfAborted();
        await printSheet(job, { width, height, isTurned, pixels });
        onSent(++sent);
      }
      const isBackFree = ticket.sides !== 'one' && sheets.length % 2 === 1;
      if (isBackFree && round < rounds) await printSheet(job, { ...EMPTY, isTurned });
    }
    signal.throwIfAborted();
  } catch (error) {
    await endPrinting(job, true);
    throw error;
  }
  await endPrinting(job, false);
  return true;
}

/**
 * Tells how often the pages must be sent.
 *
 * @param {number} copies The wanted copies.
 * @param {number} mostCopies How many the printer makes on its own.
 * @returns {number} Once when the printer can make them, else once for each copy.
 */
export function roundsOf(copies, mostCopies) {
  return copies > mostCopies ? copies : 1;
}
