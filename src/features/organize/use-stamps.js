/**
 * @file Tells components which headers, page numbers and watermarks to draw over the pages: those that
 * are not in the file like this, and the one that is being made.
 */
import { useMemo } from 'react';
import { isInFile } from '../../services/marks/replay.js';
import { STAMP_KINDS } from '../../services/stamps/settings.js';
import { useEditsStore } from '../../stores/edits-store.js';
import { useOrganizeStore } from '../../stores/organize-store.js';
import { pagesOfTool } from './organize-tools.js';

/** @typedef {import('../../services/stamps/settings.js').Stamp} Stamp */

/** @type {{ stamps: Stamp[], hidden: string[] }} */
const NOTHING = { stamps: [], hidden: [] };

/**
 * Follows what must be drawn.
 *
 * @param {number} id The document, or a file that only gives pages, which has nothing.
 * @returns {{ stamps: Stamp[], hidden: string[] }} What to draw, and the layers of the file that show
 *   something else now.
 */
export function useStamps(id) {
  const edits = useEditsStore((state) => state[id]);
  const tool = useOrganizeStore((state) =>
    state.tool?.kind === 'stamp' && state.tool.id === id ? state.tool : null,
  );
  const chosen = useOrganizeStore((state) => state.chosen[id]?.pages);
  const now = edits?.now;
  const { fileStamps, stampLayers } = edits ?? {};
  return useMemo(() => {
    if (!now || !fileStamps || !stampLayers) return NOTHING;
    /** @type {Stamp[]} */
    const stamps = [];
    /** @type {string[]} */
    const hidden = [];
    for (const kind of STAMP_KINDS) {
      const draft = tool?.draft.kind === kind ? tool.draft : null;
      const stamp =
        draft && tool ? { ...draft, pages: scopeOf(tool, now, chosen) } : now.stamps[kind];
      if (!draft && isInFile(kind, now, fileStamps)) continue;
      if (stamp) stamps.push(stamp);
      const layer = stampLayers[kind];
      if (layer) hidden.push(layer);
    }
    return stamps.length + hidden.length > 0 ? { stamps, hidden } : NOTHING;
  }, [now, fileStamps, stampLayers, tool, chosen]);
}

/**
 * Finds the pages of the tool in use.
 *
 * @param {import('../../stores/organize-store.js').StampTool} tool The tool.
 * @param {import('../../services/marks/replay.js').Marks} now The document.
 * @param {number[]} [chosen] The chosen pages.
 * @returns {number[] | null} Their lasting numbers, or null for all.
 */
function scopeOf(tool, { order }, chosen = []) {
  // Without another order every chosen page is there.
  return pagesOfTool(tool, order ?? chosen.map((page) => ({ page, turns: 0 })), chosen);
}
