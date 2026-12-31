/**
 * @file Frames on the pages around marks whose comments a search found.
 */
import { createPortal } from 'react-dom';
import { useEditsStore } from '../../stores/edits-store.js';
import { useSearchStore } from '../../stores/search-store.js';
import { useWindowStore } from '../../stores/window-store.js';
import { placeStyle } from '../review/on-page.js';

/**
 * Draws the frames. They only repeat what the search panel says.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {import('../../services/pdf/mark-layers.js').MarkLayer[]} props.layers The pages.
 * @returns {import('react').ReactNode} The frames.
 */
export function CommentMatches({ id, layers }) {
  const isOpen = useWindowStore((state) => state.panel === 'search');
  const matches = useSearchStore((state) => state.found[id]?.matches);
  const current = useSearchStore((state) =>
    state.current?.id === id ? matches?.[state.current.index]?.mark : undefined,
  );
  const marks = useEditsStore((state) => state[id]?.now.marks);
  if (!isOpen || !matches || !marks) return null;
  const found = new Set(matches.flatMap(({ mark }) => mark ?? []));
  if (found.size === 0) return null;
  return layers.map((layer) =>
    createPortal(
      <div aria-hidden="true" className="comment-matches">
        {marks
          .filter((mark) => mark.page === layer.page && found.has(mark.id))
          .map((mark) => (
            <span
              key={mark.id}
              className={mark.id === current ? 'current' : undefined}
              style={placeStyle(layer, mark.rect)}
            />
          ))}
      </div>,
      layer.element,
      `found ${layer.page}`,
    ),
  );
}
