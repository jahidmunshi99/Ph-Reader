/**
 * @file The pages of a document (S04). PDF.js draws them; this part gives it the place and connects
 * it with the commands and the state.
 */
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getPdf } from '../../services/pdf/engine.js';
import { createViewer } from '../../services/pdf/viewer.js';
import { changeView, useDocumentsStore } from '../../stores/documents-store.js';
import { FloatingToolbar } from '../review/FloatingToolbar.jsx';
import { MarkLayers } from '../review/MarkLayers.jsx';
import { useWindowStore } from '../../stores/window-store.js';
import { classNames } from '../../utils/class-names.js';
import { registerViewer } from './reader-actions.js';
import './reader.css';

/**
 * Draws the pages. A document with another number gets a new viewer.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document A ready document.
 * @param {boolean} props.isFocusColumn Whether everything beside the pages is darker.
 * @param {(url: string) => void} props.onLink Called when a link to somewhere else is chosen. Must be
 *   the same function every time.
 * @returns {import('react').JSX.Element} The scrolling page area.
 */
export function PageArea({ document, isFocusColumn, onLink }) {
  const { t } = useTranslation();
  const container = useRef(/** @type {HTMLDivElement | null} */ (null));
  const tool = useDocumentsStore((state) => state.tool);
  const { id, view } = document;
  const hasTools = useWindowStore(
    ({ workspace }) => workspace === 'review' || workspace === 'edit',
  );
  const firstView = useRef(view);
  const [layers, setLayers] = useState(
    /** @type {import('../../services/pdf/mark-layers.js').MarkLayer[]} */ ([]),
  );

  useEffect(() => {
    const pdf = getPdf(id);
    if (!container.current || !pdf) return undefined;
    const viewer = createViewer({
      container: container.current,
      pdf,
      view: firstView.current,
      onChange: (change) => {
        firstView.current = { ...firstView.current, ...change };
        changeView(id, change);
      },
      onLink,
      onLayers: setLayers,
    });
    const unregister = registerViewer(viewer);
    viewer.focus();
    return () => {
      unregister();
      viewer.destroy();
    };
  }, [id, onLink]);

  const drag = useHandTool(tool === 'hand');
  return (
    <>
      <div
        ref={container}
        data-region
        role="region"
        tabIndex={0}
        aria-label={t('reader.pages', { name: document.name })}
        {...drag}
        className={classNames(
          'peer absolute inset-0 overflow-auto bg-surface-canvas outline-none',
          isFocusColumn && 'focus-column',
          hasTools && 'review',
          tool === 'hand' && 'hand-tool cursor-grab active:cursor-grabbing',
        )}
      >
        <div className="pdfViewer" />
      </div>
      <MarkLayers document={document} layers={layers} area={container} />
      <FloatingToolbar area={container} />
      {/* Above the pages, which would cover an outline of the area itself. */}
      <span className="pointer-events-none absolute inset-0 border-2 border-transparent peer-focus-visible:border-accent-base" />
    </>
  );
}

/**
 * Moves the pages with the mouse.
 *
 * @param {boolean} isOn Whether the hand is chosen.
 * @returns {import('react').HTMLAttributes<HTMLDivElement>} Handlers for the scrolling element.
 */
function useHandTool(isOn) {
  const last = useRef(/** @type {{ x: number, y: number } | null} */ (null));
  if (!isOn) return {};
  const stop = () => {
    last.current = null;
  };
  return {
    onPointerDown: (event) => {
      const isLink = event.target instanceof Element && event.target.closest('a');
      const { currentTarget: area } = event;
      const box = area.getBoundingClientRect();
      // The scroll bars are part of the element, but not of its inner width and height.
      const isScrollBar =
        event.clientX - box.left > area.clientWidth || event.clientY - box.top > area.clientHeight;
      if (event.button !== 0 || event.pointerType === 'touch' || isLink || isScrollBar) return;
      last.current = { x: event.clientX, y: event.clientY };
      area.setPointerCapture(event.pointerId);
    },
    onPointerMove: (event) => {
      if (!last.current) return;
      event.currentTarget.scrollBy({
        left: last.current.x - event.clientX,
        top: last.current.y - event.clientY,
        behavior: 'instant',
      });
      last.current = { x: event.clientX, y: event.clientY };
    },
    onPointerUp: stop,
    onPointerCancel: stop,
  };
}
