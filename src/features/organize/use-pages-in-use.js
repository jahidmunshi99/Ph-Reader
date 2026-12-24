/**
 * @file Tells components which pages the tools of Organize would work on.
 */
import { useMemo } from 'react';
import { useEditsStore } from '../../stores/edits-store.js';
import { useOrganizeStore } from '../../stores/organize-store.js';
import { orderOf, pagesInUse } from './organize-actions.js';

/**
 * Follows the pages of a document and the choice.
 *
 * @param {import('../../stores/documents-store.js').OpenDocument} document The document.
 * @returns {ReturnType<typeof pagesInUse> & { order: import('../../services/pdf/page-order.js').Order }}
 *   The pages in use, and all pages.
 */
export function usePagesInUse(document) {
  const order = useEditsStore((state) => orderOf(document, state));
  const chosen = useOrganizeStore((state) => state.chosen[document.id]?.pages);
  return useMemo(
    () => ({ order, ...pagesInUse(document, order, chosen ?? []) }),
    [document, order, chosen],
  );
}
