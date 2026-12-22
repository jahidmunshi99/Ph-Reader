/**
 * @file Home (S03): open a file, popular tools and recent files. Recent files come with the reader.
 */
import {
  ArrowRight,
  Files,
  FolderOpen,
  MessageSquare,
  ScanText,
  Shield,
  TextCursorInput,
  Type,
  Upload,
} from 'lucide-react';
import { Button as AriaButton } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { Button, LinkButton } from '../../components/common/Button.jsx';
import { Shortcut } from '../../components/common/Shortcut.jsx';
import { openWorkspace } from '../../stores/window-store.js';

/** The popular tools and the workspace each one opens. */
const TOOLS = /** @type {const} */ ([
  { id: 'comment', icon: MessageSquare, workspace: 'review' },
  { id: 'edit', icon: Type, workspace: 'edit' },
  { id: 'organize', icon: Files, workspace: 'organize' },
  { id: 'forms', icon: TextCursorInput, workspace: 'read' },
  { id: 'protect', icon: Shield, workspace: 'protect' },
  { id: 'recognise', icon: ScanText, workspace: 'process' },
  { id: 'convert', icon: Upload, workspace: 'process' },
]);

/**
 * Draws Home.
 *
 * @returns {import('react').JSX.Element} The screen.
 */
export function Home() {
  const { t } = useTranslation();
  const open = useCommandView()('open');
  return (
    <div className="flex min-h-full flex-col gap-7 px-7 py-6 compact:px-10 compact:py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-display font-bold">{t('home.welcome')}</h1>
          <p className="mt-1.5 text-secondary">{t('home.intro')}</p>
        </div>
        <div className="flex items-center gap-2.5">
          {open.keys && <Shortcut keys={open.keys} />}
          <Button
            look="primary"
            size="main"
            icon={FolderOpen}
            unavailableReason={open.reason}
            onPress={() => runCommand('open')}
          >
            {open.name}
          </Button>
        </div>
      </div>
      <section aria-labelledby="home-tools">
        <div className="mb-2 flex items-center justify-between">
          <h2 id="home-tools" className="text-title-s font-semibold">
            {t('home.tools')}
          </h2>
          <LinkButton onPress={() => runCommand('commandPalette')}>
            {t('home.allTools')}
            <ArrowRight size={14} aria-hidden="true" className="ml-1" />
          </LinkButton>
        </div>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-3">
          {TOOLS.map(({ id, icon: Icon, workspace }) => (
            <AriaButton
              key={id}
              onPress={() => openWorkspace(workspace)}
              className="focus-ring state-surface-raised flex min-h-13.5 items-center gap-3 rounded-card border border-line-divider px-3 text-left font-semibold"
            >
              <span className="grid size-8 shrink-0 place-content-center rounded-control bg-accent-soft text-accent-base">
                <Icon size={16} aria-hidden="true" />
              </span>
              {t(`home.tool.${id}`)}
            </AriaButton>
          ))}
        </div>
      </section>
      <section aria-labelledby="home-recent" className="flex flex-1 flex-col">
        <h2 id="home-recent" className="mb-2 text-title-s font-semibold">
          {t('home.recent')}
        </h2>
        <div className="grid min-h-40 flex-1 place-content-center rounded-card border border-dashed border-line-control p-6 text-center">
          <p className="text-title-m font-semibold">{t('home.emptyTitle')}</p>
          <p className="mt-1 text-secondary">{t('home.emptyText')}</p>
        </div>
      </section>
    </div>
  );
}
