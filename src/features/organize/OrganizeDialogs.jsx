/**
 * @file The dialogs of Organize. They show small pages, so they are loaded with PDF.js only when one is
 * opened.
 */
import { lazy, Suspense } from 'react';
import { shownDocument } from '../reader/reader-actions.js';
import { useDocumentsStore } from '../../stores/documents-store.js';
import { useWindowStore } from '../../stores/window-store.js';

const CombineDialog = lazy(() => import('./CombineDialog.jsx'));
const SplitDialog = lazy(() => import('./SplitDialog.jsx'));
const SourceDialog = lazy(() => import('./SourceDialog.jsx'));

/**
 * Draws the open one.
 *
 * @returns {import('react').JSX.Element | null} The dialog.
 */
export function OrganizeDialogs() {
  const dialog = useWindowStore((state) => state.dialog);
  // Draws again when the document changes.
  useDocumentsStore();
  if (dialog !== 'combine' && dialog !== 'split' && dialog !== 'sourcePages') return null;
  const document = shownDocument();
  return (
    <Suspense>
      {dialog === 'combine' && <CombineDialog document={document} />}
      {dialog === 'split' && document && <SplitDialog document={document} />}
      {dialog === 'sourcePages' && document && <SourceDialog document={document} />}
    </Suspense>
  );
}
