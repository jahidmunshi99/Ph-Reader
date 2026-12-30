/**
 * @file The open dialog for exporting and converting. Loaded only when one is opened, because most of
 * them need PDF.js.
 */
import { useState } from 'react';
import { CommentsDialog } from './CommentsDialog.jsx';
import { FromPicturesDialog } from './FromPicturesDialog.jsx';
import { FromTextDialog } from './FromTextDialog.jsx';
import { ImagesDialog } from './ImagesDialog.jsx';
import { OfficeDialog } from './OfficeDialog.jsx';
import { PicturesDialog } from './PicturesDialog.jsx';
import { ProgressDialog } from './ProgressDialog.jsx';
import { ShrinkDialog } from './ShrinkDialog.jsx';
import { TextDialog } from './TextDialog.jsx';

/**
 * Draws a dialog.
 *
 * @param {object} props
 * @param {import('../../stores/window-store.js').ConvertDialog} props.dialog Which one.
 * @param {import('../../stores/documents-store.js').OpenDocument | null} props.document The document on
 *   the screen.
 * @returns {import('react').JSX.Element | null} The dialog, or null when it needs a document.
 */
export default function OpenDialog({ dialog, document: shown }) {
  // A new document can come on the screen while the dialog still tells how it was made.
  const [document] = useState(shown);
  if (dialog === 'exportProgress') return <ProgressDialog />;
  if (dialog === 'imagesToPdf') return <FromPicturesDialog />;
  if (dialog === 'textToPdf') return <FromTextDialog />;
  if (dialog === 'officeToPdf') return <OfficeDialog />;
  if (!document) return null;
  if (dialog === 'exportImages') return <ImagesDialog document={document} />;
  if (dialog === 'exportPictures') return <PicturesDialog document={document} />;
  if (dialog === 'exportComments') return <CommentsDialog document={document} />;
  if (dialog === 'exportText') return <TextDialog document={document} />;
  return <ShrinkDialog document={document} />;
}
