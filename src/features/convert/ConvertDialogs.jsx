/**
 * @file The place of the dialogs for exporting and converting in the window.
 */
import { lazy, Suspense } from 'react';
import { useDocumentsStore } from '../../stores/documents-store.js';
import { useWindowStore } from '../../stores/window-store.js';
import { shownDocument } from '../reader/reader-actions.js';

const OpenDialog = lazy(() => import('./OpenDialog.jsx'));

const DIALOGS = /** @type {const} */ ([
  'exportImages',
  'exportText',
  'exportPictures',
  'exportComments',
  'imagesToPdf',
  'textToPdf',
  'officeToPdf',
  'makeSmaller',
  'exportProgress',
]);

/**
 * Draws the open one.
 *
 * @returns {import('react').JSX.Element | null} The dialog.
 */
export function ConvertDialogs() {
  const open = useWindowStore((state) => state.dialog);
  // Draws again when the document changes.
  useDocumentsStore();
  const dialog = DIALOGS.find((item) => item === open);
  if (!dialog) return null;
  return (
    <Suspense>
      <OpenDialog dialog={dialog} document={shownDocument()} />
    </Suspense>
  );
}
