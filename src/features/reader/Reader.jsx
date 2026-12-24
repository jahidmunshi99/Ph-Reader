/**
 * @file A document in a workspace: its toolbar, the pages or how far opening is,
 * and the list of tools.
 */
import { FolderOpen, Redo2, Save, Undo2, X } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { Toolbar } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { Button } from '../../components/common/Button.jsx';
import { CommandButton } from '../../components/common/CommandButton.jsx';
import { Banner } from '../../components/common/Message.jsx';
import { ToolList } from '../../components/layout/ToolList.jsx';
import { closeSaveProblem, useEditsStore, writeDocument } from '../../stores/edits-store.js';
import { useIsForms } from '../../stores/form-store.js';
import { useOrganizeStore } from '../../stores/organize-store.js';
import { EditToolbar } from '../edit/EditToolbar.jsx';
import { FormToolbar } from '../forms/FormToolbar.jsx';
import { OrganizeNotices } from '../organize/OrganizeNotices.jsx';
import { OrganizeToolbar } from '../organize/OrganizeToolbar.jsx';
import { ToolBar } from '../organize/ToolBar.jsx';
import { ProtectToolbar } from '../protect/ProtectToolbar.jsx';
import { ReviewToolbar } from '../review/ReviewToolbar.jsx';
import { PasswordDialog } from './PasswordDialog.jsx';
import { Line, ReadToolbar } from './ReadToolbar.jsx';

/** Workspaces that have their tools. @type {string[]} */
const BUILT = ['read', 'review', 'edit', 'organize', 'protect'];

const DocumentArea = lazy(() => import('./DocumentArea.jsx'));

/**
 * Draws the document. The pages stay the same in every workspace; each one has a toolbar of its own.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The active one.
 * @param {import('../../app/workspaces.js').WorkspaceId} props.workspace The current workspace.
 * @returns {import('react').JSX.Element} The screen.
 */
export function Reader({ document, workspace }) {
  const { t } = useTranslation();
  const { id, name, state, problem } = document;
  const view = useCommandView();
  const isReady = state === 'ready';
  const isForms = useIsForms();
  const tool = useOrganizeStore((organize) => organize.tool);
  const hasTool = workspace === 'organize' && isReady && tool?.id === id;
  const opening = <Opening name={name} />;
  return (
    <div className="flex h-full flex-col">
      <div
        data-region
        className="flex h-12 shrink-0 items-center border-b border-line-divider bg-surface-raised px-1.5 compact:px-3"
      >
        {workspace === 'read' && !isForms ? (
          <>
            <h1 className="sr-only">{view('workspace.read').name}</h1>
            {isReady && <ReadToolbar document={document} />}
          </>
        ) : hasTool ? (
          <ToolBar document={document} tool={tool} />
        ) : (
          <WorkspaceBar document={document} workspace={workspace} />
        )}
      </div>
      <NotSaved id={id} name={name} />
      {workspace === 'organize' && isReady && <OrganizeNotices document={document} />}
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
      <div className="flex min-h-0 flex-1">
        <div className="relative min-w-0 flex-1 bg-surface-canvas">
          {state === 'opening' && opening}
          {state === 'locked' && <PasswordDialog document={document} />}
          {isReady && (
            <Suspense fallback={opening}>
              <DocumentArea key={id} document={document} />
            </Suspense>
          )}
        </div>
        <ToolList />
      </div>
    </div>
  );
}

/**
 * The one toolbar of a workspace that changes the document: its name, save and undo, its tools and the
 * way back to reading.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The active one.
 * @param {import('../../app/workspaces.js').WorkspaceId} props.workspace The current workspace.
 * @returns {import('react').JSX.Element} The toolbar.
 */
function WorkspaceBar({ document, workspace }) {
  const { t } = useTranslation();
  const view = useCommandView();
  const isForms = useIsForms();
  const name = isForms ? t('forms.title') : view(`workspace.${workspace}`).name;
  const isReady = document.state === 'ready';
  return (
    <>
      <h1 className="shrink-0 px-1.5 text-title-s font-bold">{name}</h1>
      <Line />
      <Toolbar aria-label={t('workspace.fileTools')} className="flex shrink-0 items-center gap-0.5">
        <CommandButton id="save" icon={Save} />
        <CommandButton id="undo" icon={Undo2} />
        <CommandButton id="redo" icon={Redo2} />
      </Toolbar>
      <Line />
      <div className="flex min-w-0 flex-1 items-center">
        {!BUILT.includes(workspace) && (
          <p className="text-secondary">{t('workspace.toolsNotBuilt')}</p>
        )}
        {isForms && isReady && <FormToolbar />}
        {workspace === 'review' && isReady && <ReviewToolbar />}
        {workspace === 'edit' && isReady && <EditToolbar document={document} />}
        {workspace === 'organize' && isReady && <OrganizeToolbar document={document} />}
        {workspace === 'protect' && isReady && <ProtectToolbar />}
      </div>
      <Button look="quiet" icon={X} onPress={() => runCommand('workspace.read')} className="ml-1">
        {t('workspace.close')}
        <span className="sr-only">{name}</span>
      </Button>
    </>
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
