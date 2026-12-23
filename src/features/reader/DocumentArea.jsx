/**
 * @file Everything below the toolbar of a document: navigator, pages, what lies over them, and the
 * right panel. It is loaded together with PDF.js, when the first document is opened.
 */
import { useMemo, useState } from 'react';
import { flatten, readHeadings, toSections } from '../../services/pdf/outline.js';
import { useDocumentsStore } from '../../stores/documents-store.js';
import { useWindowStore } from '../../stores/window-store.js';
import { DocumentPanel } from './DocumentPanel.jsx';
import { LinkDialog } from './LinkDialog.jsx';
import { Navigator } from './Navigator.jsx';
import { PageArea } from './PageArea.jsx';
import { ProgressLine } from './ProgressLine.jsx';
import { QuickJump } from './QuickJump.jsx';
import { useLoaded } from './use-loaded.js';

/**
 * Draws the document. Use its number as the key.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document A ready document.
 * @returns {import('react').JSX.Element} The area.
 */
export default function DocumentArea({ document }) {
  const { id, pageCount } = document;
  const isNavigatorOpen = useDocumentsStore((state) => state.isNavigatorOpen);
  const isFocusColumn = useDocumentsStore((state) => state.isFocusColumn);
  const isQuickJumpOpen = useDocumentsStore((state) => state.isQuickJumpOpen);
  const panel = useWindowStore((state) => state.panel);
  const [link, setLink] = useState(/** @type {string | null} */ (null));

  const headings = useLoaded(id, readHeadings, []);
  const sections = useMemo(
    () => headings && toSections(headings, pageCount),
    [headings, pageCount],
  );
  const all = useMemo(() => flatten(sections ?? []), [sections]);
  return (
    <div className="relative flex h-full">
      {isNavigatorOpen && <Navigator document={document} sections={sections} all={all} />}
      <div className="relative min-w-0 flex-1">
        <PageArea document={document} isFocusColumn={isFocusColumn} onLink={setLink} />
        {isFocusColumn && <ProgressLine document={document} sections={sections ?? []} all={all} />}
        {isQuickJumpOpen && <QuickJump document={document} all={all} />}
      </div>
      {panel === 'document' && <DocumentPanel id={id} />}
      {link && <LinkDialog url={link} onClose={() => setLink(null)} />}
    </div>
  );
}
