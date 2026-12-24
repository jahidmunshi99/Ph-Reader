/**
 * @file Files that a new document is made from. They are closed with the dialog.
 */
import { useCallback, useEffect, useRef } from 'react';
import { pickMaterial } from '../../services/native/conversion.js';
import { closeDocumentFile, readDocument } from '../../services/native/documents.js';
import { logProblem } from '../../services/native/log.js';

/** @typedef {import('../../services/native/conversion.js').Opened['documents'][number]} Material */

const close = (/** @type {number} */ id) =>
  void closeDocumentFile(id).catch((error) => logProblem('close', error));

/**
 * Gives what opens and closes the files of a dialog.
 *
 * @returns {{ pick: (kind: import('../../services/native/conversion.js').Material) => ReturnType<typeof pickMaterial>, drop: (id: number) => void }}
 *   `pick` shows the file dialog, and `drop` closes a file that is not needed any more.
 */
export function useMaterials() {
  const open = useRef(/** @type {Set<number>} */ (new Set()));
  useEffect(() => {
    const files = open.current;
    return () => {
      for (const id of files) close(id);
      files.clear();
    };
  }, []);
  const pick = useCallback(
    async (/** @type {import('../../services/native/conversion.js').Material} */ kind) => {
      const opened = await pickMaterial(kind);
      for (const { id } of opened.documents) open.current.add(id);
      return opened;
    },
    [],
  );
  const drop = useCallback((/** @type {number} */ id) => {
    if (open.current.delete(id)) close(id);
  }, []);
  return { pick, drop };
}

/**
 * Reads a whole file.
 *
 * @param {Material} file The file.
 * @returns {Promise<Uint8Array<ArrayBuffer>>} Its bytes.
 * @throws {import('../../services/native/call.js').NativeError} When it cannot be read.
 */
export const readWhole = ({ id, size }) => readDocument(id, 0, size);
