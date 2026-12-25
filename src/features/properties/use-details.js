/**
 * @file Reads what the Properties panel shows of a document besides its description.
 */
import { useEffect, useState } from 'react';
import { logProblem } from '../../services/native/log.js';
import { readFonts } from '../../services/native/properties.js';
import { getPdf } from '../../services/pdf/engine.js';
import { readPageSize } from '../../services/pdf/page-size.js';
import { passwordOf } from '../../stores/loading.js';

/**
 * @typedef {import('../../services/pdf/page-size.js').PageSize} PageSize
 * @typedef {import('../../services/native/properties.js').Font} Font
 *
 * @typedef {{ fonts: Font[] | null, problem: string | null }} FontsFound The fonts, those that are not
 *   embedded first, or the code of the error; neither while they are read.
 */

/**
 * Reads the size of the page that is shown.
 *
 * @param {import('../../stores/documents-store.js').OpenDocument} document The document.
 * @returns {PageSize | null} The size, or null while it is read or when it cannot be.
 */
export function usePageSize({ id, view: { page }, revision }) {
  const [size, setSize] = useState(/** @type {PageSize | null} */ (null));
  useEffect(() => {
    let isHere = true;
    const pdf = getPdf(id);
    if (!pdf) return undefined;
    readPageSize(pdf, page).then(
      (found) => {
        if (isHere) setSize(found);
      },
      (error) => {
        if (!isHere) return;
        setSize(null);
        void logProblem('properties', error);
      },
    );
    return () => {
      isHere = false;
    };
  }, [id, page, revision]);
  return size;
}

/**
 * Lists the fonts of a document.
 *
 * @param {number} id The document.
 * @returns {FontsFound} What was found.
 */
export function useFonts(id) {
  const [found, setFound] = useState(/** @type {FontsFound} */ ({ fonts: null, problem: null }));
  useEffect(() => {
    let isHere = true;
    readFonts(id, passwordOf(id)).then(
      (fonts) => {
        const missing = fonts.filter((font) => !font.isEmbedded);
        const embedded = fonts.filter((font) => font.isEmbedded);
        if (isHere) setFound({ fonts: [...missing, ...embedded], problem: null });
      },
      (error) => {
        const problem = /** @type {{ code?: string }} */ (error).code ?? 'INTERNAL';
        if (isHere) setFound({ fonts: null, problem });
        void logProblem('fonts', error);
      },
    );
    return () => {
      isHere = false;
    };
  }, [id]);
  return found;
}
