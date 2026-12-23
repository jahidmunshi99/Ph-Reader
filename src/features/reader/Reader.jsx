/**
 * @file A document in a workspace: the toolbar above and the pages, or how far opening is.
 */
import { FolderOpen } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { Button } from '../../components/common/Button.jsx';
import { Banner } from '../../components/common/Message.jsx';
import { PasswordDialog } from './PasswordDialog.jsx';
import { ReadToolbar } from './ReadToolbar.jsx';

/** Loaded together with PDF.js, when the first document is opened. */
const PageArea = lazy(() => import('./PageArea.jsx'));

/**
 * Draws the document. The pages stay the same in every workspace; only the tools change.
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
      <div
        data-region
        className="flex h-11 shrink-0 items-center gap-3 border-b border-line-divider bg-surface-raised px-4"
      >
        <h1 className="border-r border-line-divider pr-3 text-title-s font-bold">{place}</h1>
        {workspace !== 'read' && <p className="text-secondary">{t('workspace.toolsNotBuilt')}</p>}
        {workspace === 'read' && state === 'ready' && <ReadToolbar document={document} />}
      </div>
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
            <PageArea key={id} document={document} />
          </Suspense>
        )}
      </div>
    </div>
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
