/**
 * @file What the author of a document allows for printing.
 */
import { PermissionFlag } from 'pdfjs-dist/legacy/build/pdf.mjs';

/** Sharp enough for small letters, and small enough for every printer. */
const DPI = 300;
/** What is left when the author allows only a coarse print. */
const COARSE_DPI = 150;

/**
 * Tells how finely a document may be printed.
 *
 * @param {import('../pdf/engine.js').Pdf} pdf The document.
 * @returns {Promise<number>} Pixels for each inch; 0 when printing is forbidden.
 */
export async function allowedDpi(pdf) {
  const allowed = await pdf.getPermissions();
  if (!allowed) return DPI;
  if (!allowed.has(PermissionFlag.PRINT)) return 0;
  return allowed.has(PermissionFlag.PRINT_HIGH_QUALITY) ? DPI : COARSE_DPI;
}
