/**
 * @file The dialogs of Protect.
 */
import { useDocumentsStore } from '../../stores/documents-store.js';
import { useWindowStore } from '../../stores/window-store.js';
import { shownDocument } from '../reader/reader-actions.js';
import { RedactDialog, RedactReport } from './RedactDialog.jsx';
import { SecurityDialog } from './SecurityDialog.jsx';
import { VisualSignatureDialog } from './VisualSignatureDialog.jsx';

/**
 * Draws the open one.
 *
 * @returns {import('react').JSX.Element | null} The dialog.
 */
export function ProtectDialogs() {
  const dialog = useWindowStore((state) => state.dialog);
  // Draws again when the document changes.
  useDocumentsStore();
  if (dialog === 'redactReport') return <RedactReport />;
  if (dialog === 'redact') {
    const document = shownDocument();
    return document && <RedactDialog key={document.id} document={document} />;
  }
  if (dialog === 'visualSignature') return <VisualSignatureDialog />;
  if (dialog !== 'setPassword' && dialog !== 'security') return null;
  const document = shownDocument();
  if (!document) return null;
  const first = dialog === 'security' ? 'summary' : 'password';
  return <SecurityDialog key={document.id} document={document} first={first} />;
}
