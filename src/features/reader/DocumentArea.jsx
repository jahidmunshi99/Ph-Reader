/**
 * @file A document below its toolbar: the left side, pages, what lies over them, and the right
 * panel. It is loaded together with PDF.js, when the first document is opened.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Banner } from '../../components/common/Message.jsx';
import { openLink } from '../../services/native/documents.js';
import { hasXfaForm } from '../../services/pdf/extras.js';
import { flatten, readHeadings, toSections } from '../../services/pdf/outline.js';
import { isOnPage } from '../../services/pdf/text-search.js';
import { useDocumentsStore } from '../../stores/documents-store.js';
import { markOf } from '../../stores/edits-store.js';
import { useSearchStore } from '../../stores/search-store.js';
import { useSettingsStore } from '../../stores/settings-store.js';
import { showDialog, useWindowStore } from '../../stores/window-store.js';
import { CoverNotice, EditNotices } from '../edit/EditNotices.jsx';
import { FieldsPanel, useIsFieldListShown } from '../forms/FieldsPanel.jsx';
import { PropertiesPanel } from '../properties/PropertiesPanel.jsx';
import { RedactPanel, useIsRedactListShown } from '../protect/RedactPanel.jsx';
import { SignaturesPanel, useIsSignaturesShown } from '../protect/SignaturesPanel.jsx';
import { RecognisedPanel, useIsRecognisedShown } from '../recognise/RecognisedPanel.jsx';
import { RecogniseNote } from '../recognise/RecogniseNote.jsx';
import { Connector } from '../review/Connector.jsx';
import { ReviewPanel } from '../review/ReviewPanel.jsx';
import { useIsStreamShown } from '../review/ReviewToolbar.jsx';
import { LeftSide } from './LeftSide.jsx';
import { LinkDialog } from './LinkDialog.jsx';
import { PageArea } from './PageArea.jsx';
import { PrintDialog } from '../print/PrintDialog.jsx';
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
  const { t } = useTranslation();
  const { id, pageCount } = document;
  const isFocusColumn = useDocumentsStore((state) => state.isFocusColumn);
  const isQuickJumpOpen = useDocumentsStore((state) => state.isQuickJumpOpen);
  const panel = useWindowStore((state) => state.panel);
  const [link, setLink] = useState(/** @type {string | null} */ (null));
  const followLink = useCallback((/** @type {string} */ url) => {
    if (useSettingsStore.getState().settings.askLinks) setLink(url);
    // The dialog shows the address and says why it does not open.
    else openLink(url).catch(() => setLink(url));
  }, []);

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
  useEffect(() => {
    const mark = match?.mark && markOf(id, match.mark);
    const inText = match && !match.mark ? match : null;
    const all = matches?.filter(isOnPage) ?? [];
    withViewer((viewer) => viewer.showMatches(all, inText, mark || null));
  }, [id, matches, match]);
  const isStreamShown = useIsStreamShown();
  const isRedactListShown = useIsRedactListShown();
  const isSignaturesShown = useIsSignaturesShown();
  const isRecognisedShown = useIsRecognisedShown(id);
  const isFieldListShown = useIsFieldListShown();
  const isPrinting = useWindowStore((state) => state.dialog === 'print');
  const hasXfa = useLoaded(id, hasXfaForm, false);
  return (
    <div className="flex h-full flex-col">
      {hasXfa && (
        <Banner tone="warning" title={t('reader.xfa.title')} text={t('reader.xfa.text')} />
      )}
      <EditNotices document={document} />
      <div className="relative flex min-h-0 flex-1">
        <LeftSide document={document} sections={sections} all={all} />
        <div className="relative min-w-0 flex-1">
          <PageArea document={document} isFocusColumn={isFocusColumn} onLink={followLink} />
          {isFocusColumn && (
            <ProgressLine document={document} sections={sections ?? []} all={all} />
          )}
          {matches && (
            <SearchMarks matches={matches} pageCount={pageCount} isFocusColumn={isFocusColumn} />
          )}
          <CoverNotice id={id} />
          <RecogniseNote id={id} />
          {isQuickJumpOpen && <QuickJump document={document} all={all} />}
        </div>
        {isStreamShown && <ReviewPanel document={document} />}
        {isStreamShown && <Connector />}
        {isRedactListShown && <RedactPanel document={document} />}
        {isSignaturesShown && <SignaturesPanel document={document} />}
        {isRecognisedShown && <RecognisedPanel id={id} />}
        {isFieldListShown && <FieldsPanel document={document} />}
        {panel === 'search' && <SearchPanel />}
        {panel === 'properties' && <PropertiesPanel document={document} />}
        {isPrinting && <PrintDialog document={document} onClose={() => showDialog(null)} />}
        {link && <LinkDialog url={link} onClose={() => setLink(null)} />}
      </div>
    </div>
  );
}
