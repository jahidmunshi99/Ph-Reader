/**
 * @file Opens a document together with its changes for a moment, for printing and reading its pages.
 */
import { closeDocumentFile } from '../../services/native/documents.js';
import { previewDocument } from '../../services/native/marks.js';
import { closePdf, openPdf } from '../../services/pdf/engine.js';
import { sourceOf } from '../../stores/edits-store.js';

/**
 * Makes a temporary file with all changes and opens it.
 *
 * @param {number} id The document.
 * @param {import('../../services/native/marks.js').Source} [given] It with its changes, when they are
 *   known already.
 * @returns {Promise<{ pdf: import('../../services/pdf/engine.js').Pdf, close: () => Promise<void> } | null>}
 *   The changed document, which must be closed, or null when nothing was changed since it was opened.
 * @throws {import('../../services/native/call.js').NativeError} When the file cannot be made.
 */
export async function openChanged(id, given) {
  const source = given ?? (await sourceOf(id));
  const { operations, objects, order, stamps, fields } = source.changes;
  if (operations.length + objects.length + stamps.length + fields.length === 0 && !order)
    return null;
  const file = await previewDocument(source);
  const close = async () => {
    await closePdf(file.id);
    await closeDocumentFile(file.id);
  };
  try {
    const pdf = await new Promise((resolve, reject) => {
      openPdf(file, {
        password: (give, isWrong) => {
          if (isWrong || source.password === null) reject(new Error('password'));
          else give(source.password);
        },
        lost: reject,
      }).then(resolve, reject);
    });
    return { pdf, close };
  } catch (error) {
    await close();
    throw error;
  }
}
