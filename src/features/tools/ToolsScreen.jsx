/**
 * @file The Tools page: every tool with a line about what it does. It is beside Home in the tab row.
 */
import { Button } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { TOOLS } from '../../app/tools.js';
import { activeDocument, useDocumentsStore } from '../../stores/documents-store.js';
import { openWorkspace, showDialog } from '../../stores/window-store.js';

/**
 * Draws the page.
 *
 * @returns {import('react').JSX.Element} The page.
 */
export function ToolsScreen() {
  const { t } = useTranslation();
  const document = useDocumentsStore(activeDocument);
  return (
    <div className="px-7 py-6 compact:px-10 compact:py-8">
      <h1 className="text-display font-bold">{t('tools.title')}</h1>
      <p className="mt-1.5 truncate text-secondary">
        {document ? t('tools.usedOn', { name: document.name }) : t('tools.needsFile')}
      </p>
      <ul className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-3.5">
        {TOOLS.map(({ id, icon: Icon, workspace }) => (
          <li key={id} className="flex">
            <Button
              onPress={() => {
                openWorkspace(workspace);
                if (id === 'combine') showDialog('combine');
              }}
              className="focus-ring state-surface-raised flex flex-1 flex-col items-start rounded-card border border-line-divider p-4.5 text-left"
            >
              <span className="mb-3 grid size-10 place-content-center rounded-control bg-accent-soft text-accent-base">
                <Icon size={20} aria-hidden="true" />
              </span>
              <span className="text-title-s font-semibold">{t(`tool.${id}`)}</span>
              <span className="mt-1 text-small text-secondary">{t(`tools.about.${id}`)}</span>
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
