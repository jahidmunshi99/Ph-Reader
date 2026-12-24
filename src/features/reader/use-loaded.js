/**
 * @file Waits for something that is read from a document.
 */
import { useEffect, useState } from 'react';
import { logProblem } from '../../services/native/log.js';
import { getPdf } from '../../services/pdf/engine.js';
import { useRevision } from '../../stores/documents-store.js';

/**
 * Reads something from a document, and again when its pages change. A problem is logged and gives the fallback.
 *
 * @template Value
 * @param {number} id The document. Use it as the key of the component.
 * @param {(pdf: import('../../services/pdf/engine.js').Pdf) => Promise<Value>} read Reads it. Must
 *   be the same function every time.
 * @param {Value} fallback What to use when it cannot be read.
 * @returns {Value | null} The answer, or null while it is read.
 */
export function useLoaded(id, read, fallback) {
  const [value, setValue] = useState(/** @type {Value | null} */ (null));
  const [ifNot] = useState(fallback);
  const revision = useRevision(id);
  useEffect(() => {
    let isHere = true;
    const pdf = getPdf(id);
    if (!pdf) return undefined;
    read(pdf)
      .catch((error) => {
        if (getPdf(id) === pdf) void logProblem('reader', error);
        return ifNot;
      })
      .then((answer) => {
        if (isHere) setValue(answer);
      });
    return () => {
      isHere = false;
    };
  }, [id, read, ifNot, revision]);
  return value;
}
