/**
 * @file A document in a workspace: the toolbars above and the pages, or how far
 * opening is.
 */
import { FolderOpen, Save } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { Button } from '../../components/common/Button.jsx';
import { Banner } from '../../components/common/Message.jsx';
import { closeSaveProblem, useEditsStore, writeDocument } from '../../stores/edits-store.js';
import { EditToolbar } from '../edit/EditToolbar.jsx';
import { OrganizeNotices } from '../organize/OrganizeNotices.jsx';
import { OrganizeToolbar } from '../organize/OrganizeToolbar.jsx';
import { ReviewToolbar } from '../review/ReviewToolbar.jsx';
import { PasswordDialog } from './PasswordDialog.jsx';
import { ReadToolbar } from './ReadToolbar.jsx';

/** Workspaces that have their tools. @type {string[]} */
const BUILT = ['read', 'review', 'edit', 'organize'];

const DocumentArea = lazy(() => import('./DocumentArea.jsx'));

/**
 * Draws the document. The pages and the first toolbar stay the same in every workspace. A workspace
 * with tools of its own has them in a second row.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The active one.
 * @param {import('../../app/workspaces.js').WorkspaceId} props.workspace The current workspace.
 * @returns {import('react').JSX.Element} The screen.
 */
export function Reader({ document, workspace }) {
  const { t } = useTranslation();
  const { id, name, state, problem } = document;
  const place = useCommandView()(`workspace.${workspace}`).name;
  const opening = <Opening name={name} />;
  return (
    <div className="flex h-full flex-col">
      <div data-region className="shrink-0 bg-surface-raised">
        <div className="flex h-12 items-center border-b border-line-divider px-1.5 compact:px-3">
          {state === 'ready' && <ReadToolbar document={document} />}
        </div>
        {workspace === 'read' ? (
          <h1 className="sr-only">{place}</h1>
        ) : (
          <div className="flex h-10.5 items-center gap-3 border-b border-line-divider bg-surface-chrome px-4">
            <h1 className="border-r border-line-divider pr-3 text-title-s font-bold">{place}</h1>
            {!BUILT.includes(workspace) && (
              <p className="text-secondary">{t('workspace.toolsNotBuilt')}</p>
            )}
            {workspace === 'review' && state === 'ready' && <ReviewToolbar />}
            {workspace === 'edit' && state === 'ready' && <EditToolbar document={document} />}
            {workspace === 'organize' && state === 'ready' && <OrganizeToolbar />}
          </div>
        )}
      </div>
      <NotSaved id={id} name={name} />
      {workspace === 'organize' && state === 'ready' && <OrganizeNotices document={document} />}
      {state === 'failed' && (
        <Banner
          tone="danger"
          title={t('reader.failed', { name })}
          text={t(`error.${problem ?? 'INTERNAL'}`)}
          actions={
            <Button look="primary" icon={FolderOpen} onPress={() => runCommand('open')}>
              {t('reader.openOther')}
            </Button>
          }
        />
      )}
      <div className="relative min-h-0 flex-1 bg-surface-canvas">
        {state === 'opening' && opening}
        {state === 'locked' && <PasswordDialog document={document} />}
        {state === 'ready' && (
          <Suspense fallback={opening}>
            <DocumentArea key={id} document={document} />
          </Suspense>
        )}
      </div>
    </div>
  );
}

/**
 * Says that the last saving failed.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {string} props.name File name.
 * @returns {import('react').JSX.Element | null} The message.
 */
function NotSaved({ id, name }) {
  const { t } = useTranslation();
  const edits = useEditsStore((state) => state[id]);
  if (edits?.state !== 'ready' || !edits.problem) return null;
  return (
    <Banner
      tone="danger"
      title={t('saving.failed', { name })}
      text={t(`error.${edits.problem}`)}
      onClose={() => closeSaveProblem(id)}
      actions={
        <Button look="primary" icon={Save} onPress={() => void writeDocument(id, true)}>
          {t('saving.copy')}
        </Button>
      }
    />
  );
}

/**
 * Says that a document is being opened. It appears only when that takes a moment.
 *
 * @param {object} props
 * @param {string} props.name File name.
 * @returns {import('react').JSX.Element} The words.
 */
function Opening({ name }) {
  const { t } = useTranslation();
  return (
    <p role="status" className="appear-late grid h-full place-content-center text-secondary">
      {t('reader.opening', { name })}
    </p>
  );
}
