/**
 * @file What a workspace shows without a document: that it needs one, and the way to open it.
 */
import { Combine, FileInput, FileType, FolderOpen, ImagePlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { Button } from '../../components/common/Button.jsx';
import { ToolList } from '../../components/layout/ToolList.jsx';

/** What can be done in Process without a document. */
const NEW_FILES = [
  { id: 'imagesToPdf', icon: ImagePlus },
  { id: 'textToPdf', icon: FileType },
  { id: 'officeToPdf', icon: FileInput },
];

/**
 * Draws the toolbar with the workspace's name and the empty page area.
 *
 * @param {object} props
 * @param {import('../../app/workspaces.js').WorkspaceId} props.workspace Which workspace.
 * @returns {import('react').JSX.Element} The screen.
 */
export function EmptyWorkspace({ workspace }) {
  const { t } = useTranslation();
  const view = useCommandView();
  const { name } = view(`workspace.${workspace}`);
  const open = view('open');
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-12 shrink-0 items-center border-b border-line-divider bg-surface-raised px-4">
        <h1 className="text-title-s font-bold">{name}</h1>
      </div>
      <div className="flex min-h-0 flex-1">
        <div
          data-region
          className="grid flex-1 place-content-center justify-items-center gap-2 bg-surface-canvas p-8 text-center"
        >
          <p className="text-title-m font-bold">{t('workspace.needsFile', { name })}</p>
          <p className="mb-3">{t('workspace.needsFileText')}</p>
          <Button
            look="primary"
            icon={FolderOpen}
            unavailableReason={open.reason}
            onPress={() => runCommand('open')}
          >
            {open.name}
          </Button>
          {workspace === 'organize' && (
            <Button icon={Combine} onPress={() => runCommand('combineFiles')}>
              {view('combineFiles').name}
            </Button>
          )}
          {workspace === 'process' && (
            <>
              <p className="mt-3">{t('workspace.newFiles')}</p>
              <div className="flex flex-wrap justify-center gap-2">
                {NEW_FILES.map(({ id, icon }) => (
                  <Button
                    key={id}
                    icon={icon}
                    unavailableReason={view(id).reason}
                    onPress={() => runCommand(id)}
                  >
                    {view(id).name}
                  </Button>
                ))}
              </div>
            </>
          )}
        </div>
        <ToolList />
      </div>
    </div>
  );
}
