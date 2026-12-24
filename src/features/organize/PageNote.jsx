/**
 * @file The line at the bottom of the pages in Organize: what was done, with a way back, or a hint for
 * the tool in use.
 */
import { CircleCheck, Info, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { IconButton, LinkButton } from '../../components/common/Button.jsx';
import { useEditsStore } from '../../stores/edits-store.js';
import { useOrganizeStore } from '../../stores/organize-store.js';
import { classNames } from '../../utils/class-names.js';
import { withViewer } from '../reader/reader-actions.js';

/**
 * Gives the hint for a tool. It has a place of its own below the pages, so that it covers nothing.
 *
 * @param {import('../../stores/organize-store.js').CropTool
 *   | import('../../stores/organize-store.js').StampTool} tool The tool.
 * @returns {'crop' | 'header' | 'numbers' | null} Its key, or null when the tool needs none.
 */
export function hintOf(tool) {
  if (tool.kind === 'crop') return 'crop';
  return tool.draft.kind === 'watermark' ? null : tool.draft.kind;
}

const NOTE =
  'pointer-events-auto flex min-h-9 max-w-full items-center gap-2.5 rounded-notification border border-line-divider bg-surface-raised px-3.5 py-1.5 shadow-popover';

/**
 * Draws the line.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @returns {import('react').JSX.Element | null} The line, or nothing when there is nothing to say.
 */
export function PageNote({ id }) {
  const { t } = useTranslation();
  const now = useEditsStore((state) => state[id]?.now);
  const said = useOrganizeStore((state) => state.said);
  const tool = useOrganizeStore((state) => (state.tool?.id === id ? state.tool : null));
  const hint = tool && hintOf(tool);
  // After the next change, or when it was undone, the message is not true any more.
  const done = !tool && said?.now !== undefined && said.now === now ? said : null;
  if (!hint && !done) return null;
  return (
    <div
      className={classNames(
        'pointer-events-none absolute inset-x-4 flex justify-center',
        hint ? 'bottom-0 h-14 items-center' : 'bottom-4',
      )}
    >
      {hint ? (
        <p className={NOTE}>
          <Info size={16} aria-hidden="true" className="shrink-0 text-secondary" />
          {t(`organize.${hint}.hint`)}
        </p>
      ) : (
        // Screen readers hear it from the messages below the toolbar.
        <div className={NOTE}>
          <CircleCheck size={16} aria-hidden="true" className="shrink-0 text-success-base" />
          <span>{done && t(`organize.said.${done.key}`, done.values)}</span>
          <LinkButton
            onPress={() => {
              runCommand('undo');
              // This button goes with the message.
              withViewer((viewer) => viewer.focus());
            }}
          >
            {t('organize.undoIt')}
          </LinkButton>
          <IconButton
            name={t('organize.closeNote')}
            icon={X}
            onPress={() => {
              useOrganizeStore.setState({ said: null });
              withViewer((viewer) => viewer.focus());
            }}
          />
        </div>
      )}
    </div>
  );
}
