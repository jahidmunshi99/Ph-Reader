/**
 * @file Headers, page numbers and watermarks over the pages, before they are in the file. While one is
 * being made, its places or its frame are there too.
 */
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { getPdf } from '../../services/pdf/engine.js';
import { getLayerConfig } from '../../services/pdf/extras.js';
import { partsOn } from '../../services/stamps/layout.js';
import { useEditsStore } from '../../stores/edits-store.js';
import { useOrganizeStore } from '../../stores/organize-store.js';
import { withViewer } from '../reader/reader-actions.js';
import { CropFrame } from './CropFrame.jsx';
import { StampPlaces } from './StampPlaces.jsx';
import { StampShape } from './StampShape.jsx';
import { useStamps } from './use-stamps.js';
import { WatermarkFrame } from './WatermarkFrame.jsx';

/**
 * Draws what the tools of Organize show on the pages.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The document.
 * @param {import('../../services/pdf/mark-layers.js').MarkLayer[]} props.layers The pages.
 * @returns {import('react').ReactNode} The drawings.
 */
export function StampLayers({ document, layers }) {
  const { id, pageCount, view } = document;
  const { stamps, hidden } = useStamps(id);
  const tool = useOrganizeStore((state) => (state.tool?.id === id ? state.tool : null));
  useHiddenLayers(id, hidden);

  return layers.map((layer) => {
    const parts = stamps.flatMap((stamp) => partsOn(stamp, layer, pageCount));
    const isShown = layer.position === view.page;
    const draw = (/** @type {typeof parts} */ list) =>
      list.length > 0 && (
        <svg
          viewBox={`0 0 ${layer.width} ${layer.height}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          data-stamps
        >
          <g transform={`matrix(${layer.matrix.join(' ')})`}>
            {list.map((part, index) => (
              <StampShape key={index} part={part} />
            ))}
          </g>
        </svg>
      );
    return [
      createPortal(
        draw(parts.filter(({ isBehind }) => !isBehind)),
        layer.objects,
        `front-${layer.page}`,
      ),
      // Mixed with the page, so that it looks as if it was below what is there.
      createPortal(
        draw(parts.filter(({ isBehind }) => isBehind)),
        layer.markers,
        `behind-${layer.page}`,
      ),
      tool?.kind === 'crop' &&
        tool.page === layer.page &&
        createPortal(<CropFrame tool={tool} layer={layer} />, layer.element, 'crop'),
      tool?.kind === 'stamp' &&
        isShown &&
        createPortal(
          tool.draft.kind === 'watermark' ? (
            <WatermarkFrame stamp={tool.draft} layer={layer} />
          ) : (
            <StampPlaces stamp={tool.draft} layer={layer} pageCount={pageCount} />
          ),
          layer.element,
          `places-${layer.page}`,
        ),
    ];
  });
}

/**
 * Hides what the file has where something else is drawn now, and shows it again.
 *
 * @param {number} id The document.
 * @param {string[]} hidden The layers to hide.
 */
function useHiddenLayers(id, hidden) {
  const own = useEditsStore((state) => state[id]?.stampLayers);
  // The list is a new one whenever something is drawn differently.
  const names = hidden.join(' ');
  useEffect(() => {
    const pdf = getPdf(id);
    if (!pdf || !own) return undefined;
    const hidden = names.split(' ');
    let isHere = true;
    void getLayerConfig(pdf).then((config) => {
      if (!isHere) return;
      const others = Object.values(own).filter(
        (layer) => config.getGroup(layer)?.visible === hidden.includes(layer),
      );
      for (const layer of others) config.setVisibility(layer, !hidden.includes(layer));
      if (others.length > 0) withViewer((viewer) => void viewer.updateLayers());
    });
    return () => {
      isHere = false;
    };
  }, [id, own, names]);
}
