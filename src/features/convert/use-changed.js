/**
 * @file Gives a dialog the document as it is now, with changes that are not saved yet.
 */
import { useEffect, useState } from 'react';
import { logProblem } from '../../services/native/log.js';
import { getPdf } from '../../services/pdf/engine.js';
import { startEdits } from '../../stores/edits-store.js';
import { openChanged } from '../reader/open-changed.js';

/** @typedef {import('../../services/pdf/engine.js').Pdf} Pdf */

/**
 * Opens a document with its changes as long as the dialog is there.
 *
 * @param {number} id The document. Use it as the key of the component.
 * @returns {{ pdf: Pdf | null, problem: string | null }} The document, or null while it is opened.
 */
export function useChanged(id) {
  const [state, setState] = useState(
    /** @type {{ pdf: Pdf | null, problem: string | null }} */ ({ pdf: null, problem: null }),
  );
  useEffect(() => {
    let isHere = true;
    /** @type {Awaited<ReturnType<typeof openChanged>>} */
    let changed = null;
    const close = () => changed?.close().catch((error) => logProblem('export', error));
    const open = async () => {
      await startEdits(id);
      changed = await openChanged(id);
      if (isHere) setState({ pdf: changed?.pdf ?? getPdf(id), problem: null });
      else void close();
    };
    open().catch((error) => {
      void logProblem('export', error);
      if (isHere) setState({ pdf: null, problem: error.code ?? 'INTERNAL' });
    });
    return () => {
      isHere = false;
      void close();
    };
  }, [id]);
  return state;
}
