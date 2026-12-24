/**
 * @file The left side of a document: icons for the navigator and the attachments, the one that is
 * open, and the strip that hides all of it. In Organize the pages to arrange stand in for the navigator.
 */
import { GalleryVertical, Paperclip } from 'lucide-react';
import { Toolbar } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { IconToggle } from '../../components/common/Choice.jsx';
import { SideHandle } from '../../components/layout/SideHandle.jsx';
import { leftPanelOf, useWindowStore } from '../../stores/window-store.js';
import { PagesPane } from '../organize/PagesPane.jsx';
import { DocumentPanel } from './DocumentPanel.jsx';
import { Navigator } from './Navigator.jsx';

/** @typedef {import('../../services/pdf/outline.js').Section} Section */

/**
 * Draws the left side.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The document.
 * @param {Section[] | null} props.sections The main sections, or null while they are read.
 * @param {Section[]} props.all Every section in reading order.
 * @returns {import('react').JSX.Element} The left side.
 */
export function LeftSide({ document, sections, all }) {
  const { t } = useTranslation();
  const view = useCommandView();
  const isOpen = useWindowStore((state) => state.isLeftSideOpen);
  const panel = useWindowStore(leftPanelOf);
  const isOrganize = useWindowStore((state) => state.workspace === 'organize');
  return (
    <>
      {isOpen && (
        <div data-region className="flex shrink-0">
          <Toolbar
            orientation="vertical"
            aria-label={t('window.leftSide')}
            className="flex w-11 flex-col items-center gap-1 border-r border-line-divider bg-surface-chrome py-2"
          >
            <IconToggle
              name={isOrganize ? t('organize.pages') : view('navigator').name}
              icon={GalleryVertical}
              isOn={panel === 'navigator'}
              onChange={() => runCommand('navigator')}
            />
            <IconToggle
              name={view('documentPanel').name}
              icon={Paperclip}
              isOn={panel === 'document'}
              onChange={() => runCommand('documentPanel')}
            />
          </Toolbar>
        </div>
      )}
      {panel === 'navigator' &&
        (isOrganize ? (
          <PagesPane document={document} />
        ) : (
          <Navigator document={document} sections={sections} all={all} />
        ))}
      {panel === 'document' && <DocumentPanel id={document.id} />}
      {/* With F6 the side is one stop, and the strip is one only when it stands alone. */}
      <div data-region={isOpen ? undefined : true} className="flex shrink-0">
        <SideHandle side="left" />
      </div>
    </>
  );
}
