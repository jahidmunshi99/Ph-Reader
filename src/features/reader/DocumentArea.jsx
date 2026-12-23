/**
 * @file Everything below the toolbar of a document: navigator, pages, what lies over them, and the
 * right panel. It is loaded together with PDF.js, when the first document is opened.
 */
import { useEffect, useMemo, useState } from 'react';
import { flatten, readHeadings, toSections } from '../../services/pdf/outline.js';
import { useDocumentsStore } from '../../stores/documents-store.js';
import { useSearchStore } from '../../stores/search-store.js';
import { useWindowStore } from '../../stores/window-store.js';
import { DocumentPanel } from './DocumentPanel.jsx';
import { LinkDialog } from './LinkDialog.jsx';
import { Navigator } from './Navigator.jsx';
import { PageArea } from './PageArea.jsx';
import { ProgressLine } from './ProgressLine.jsx';
import { QuickJump } from './QuickJump.jsx';
import { withViewer } from './reader-actions.js';
import { SearchMarks } from './SearchMarks.jsx';
import { SearchPanel } from './SearchPanel.jsx';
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

  const isSearchOpen = panel === 'search';
  const matches = useSearchStore((state) => (isSearchOpen ? state.found[id]?.matches : undefined));
  const match = useSearchStore((state) =>
    state.current?.id === id ? matches?.[state.current.index] : undefined,
  );
  // The pages below have made their viewer by now, because their effects run first.
  useEffect(
    () => withViewer((viewer) => viewer.showMatches(matches ?? [], match ?? null)),
    [matches, match],
  );
  return (
    <div className="relative flex h-full">
      {isNavigatorOpen && <Navigator document={document} sections={sections} all={all} />}
      <div className="relative min-w-0 flex-1">
        <PageArea document={document} isFocusColumn={isFocusColumn} onLink={setLink} />
        {isFocusColumn && <ProgressLine document={document} sections={sections ?? []} all={all} />}
        {matches && (
          <SearchMarks matches={matches} pageCount={pageCount} isFocusColumn={isFocusColumn} />
        )}
        {isQuickJumpOpen && <QuickJump document={document} all={all} />}
      </div>
      {panel === 'search' && <SearchPanel />}
      {panel === 'document' && <DocumentPanel id={id} />}
      {link && <LinkDialog url={link} onClose={() => setLink(null)} />}
    </div>
  );
}
