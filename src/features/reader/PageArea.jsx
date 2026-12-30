/**
 * @file The pages of a document (S04). PDF.js draws them; this part gives it the place and connects
 * it with the commands and the state.
 */
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getPdf } from '../../services/pdf/engine.js';
import { createViewer } from '../../services/pdf/viewer.js';
import { changeView, useDocumentsStore } from '../../stores/documents-store.js';
import { useOrganizeStore } from '../../stores/organize-store.js';
import { useSettingsStore } from '../../stores/settings-store.js';
import { FormLayers } from '../forms/FormLayers.jsx';
import { hintOf, PageNote } from '../organize/PageNote.jsx';
import { StampLayers } from '../organize/StampLayers.jsx';
import { RedactLayers } from '../protect/RedactLayers.jsx';
import { SignatureLayers } from '../protect/SignatureLayers.jsx';
import { FloatingToolbar } from '../review/FloatingToolbar.jsx';
import { MarkLayers } from '../review/MarkLayers.jsx';
import { useWordKeys } from '../review/use-word-keys.js';
import { useWindowStore } from '../../stores/window-store.js';
import { classNames } from '../../utils/class-names.js';
import { CommentMatches } from './CommentMatches.jsx';
import { registerViewer } from './reader-actions.js';
import './reader.css';

/**
 * Draws the pages. A document with another number, or with other pages, gets a new viewer.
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
  const { id, revision } = document;
  const hasOwnTools = useWindowStore(
    ({ workspace, isForms }) => workspace === 'review' || workspace === 'edit' || isForms,
  );
  const organizeTool = useOrganizeStore((state) => (state.tool?.id === id ? state.tool : null));
  const hasTools = organizeTool !== null || hasOwnTools;
  const hasHint = organizeTool !== null && hintOf(organizeTool) !== null;
  const isOrganize = useWindowStore((state) => state.workspace === 'organize');
  const { pageArea, showLinks } = useSettingsStore((state) => state.settings);
  const isFirst = useRef(true);
  const [layers, setLayers] = useState(
    /** @type {import('../../services/pdf/mark-layers.js').MarkLayer[]} */ ([]),
  );

  useEffect(() => {
    const pdf = getPdf(id);
    const { documents } = useDocumentsStore.getState();
    // How it was left, or the place that follows from a change of the pages.
    const view = documents.find((item) => item.id === id)?.view;
    if (!container.current || !pdf || !view) return undefined;
    const viewer = createViewer({
      container: container.current,
      pdf,
      view,
      onChange: (change) => changeView(id, change),
      onLink,
      onLayers: setLayers,
    });
    const unregister = registerViewer(viewer);
    // After a change of the pages the focus stays where the person is working, and so it does in a menu
    // that was opened while the document was not ready: without the focus the menu would close.
    const isInMenu = window.document.activeElement?.closest('[role="menu"]');
    if (isFirst.current && !isInMenu) viewer.focus();
    isFirst.current = false;
    return () => {
      unregister();
      viewer.destroy();
    };
  }, [id, onLink, revision]);

  useWordKeys(container);
  const drag = useHandTool(tool === 'hand');
  return (
    <>
      <div
        ref={container}
        data-region
        role="region"
        tabIndex={0}
        aria-label={t('reader.pages', { name: document.name })}
        aria-description={t('reader.wordKeys')}
        data-page-area={pageArea}
        {...drag}
        className={classNames(
          'peer isolate absolute inset-x-0 top-0 overflow-auto bg-surface-canvas outline-none',
          hasHint ? 'bottom-14' : 'bottom-0',
          isFocusColumn && 'focus-column',
          hasTools && 'review',
          showLinks && 'show-links',
          tool === 'hand' && 'hand-tool cursor-grab active:cursor-grabbing',
        )}
      >
        <div className="pdfViewer" />
      </div>
      <MarkLayers document={document} layers={layers} area={container} />
      <RedactLayers document={document} layers={layers} area={container} />
      <SignatureLayers document={document} layers={layers} />
      <StampLayers document={document} layers={layers} />
      <FormLayers document={document} layers={layers} />
      <CommentMatches id={id} layers={layers} />
      <FloatingToolbar area={container} />
      {isOrganize && <PageNote id={id} />}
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
