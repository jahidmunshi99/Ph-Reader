/**
 * @file Gives components what they need to show a command: its name, keys and whether it works now.
 */
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useDocumentsStore } from '../../stores/documents-store.js';
import { useEditsStore } from '../../stores/edits-store.js';
import { useExportStore } from '../../stores/export-store.js';
import { useFormStore } from '../../stores/form-store.js';
import { useOrganizeStore } from '../../stores/organize-store.js';
import { useReviewStore } from '../../stores/review-store.js';
import { useRecogniseStore } from '../../stores/recognise-store.js';
import { useRedactStore } from '../../stores/redact-store.js';
import { useRecentStore } from '../../stores/recent-store.js';
import { useSignaturesStore } from '../../stores/signatures-store.js';
import { useUpdatesStore } from '../../stores/updates-store.js';
import { useSettingsStore } from '../../stores/settings-store.js';
import { useWindowStore } from '../../stores/window-store.js';
import { usePlatform } from '../platform.js';
import { getCommand, shortcutOf, unavailableReason } from './registry.js';
import { formatShortcut } from './shortcuts.js';

/**
 * @typedef {object} CommandView
 * @property {string} id The command id.
 * @property {string} name Its name.
 * @property {string} [note] A word that marks news.
 * @property {string | undefined} keys Its shortcut as the system writes it.
 * @property {string | undefined} reason Why it cannot be used now.
 * @property {boolean | undefined} isCurrent Whether it is the chosen one; undefined if not a choice.
 * @property {import('../workspaces.js').WorkspaceId | undefined} workspace Where it belongs.
 */

/**
 * Describes commands. The answer follows the state of the window.
 *
 * @returns {(id: string) => CommandView} Describes one command.
 */
export function useCommandView() {
  const { t } = useTranslation('commands');
  const { os } = usePlatform();
  const state = useWindowStore();
  const documents = useDocumentsStore();
  const edits = useEditsStore();
  const tool = useReviewStore((state) => state.tool);
  const organize = useOrganizeStore();
  const redact = useRedactStore();
  const recognise = useRecogniseStore();
  const exports = useExportStore((state) => state.jobs);
  const form = useFormStore();
  const signatures = useSignaturesStore((state) => state.isOpen);
  const recent = useRecentStore();
  const settings = useSettingsStore();
  const updates = useUpdatesStore();
  return useMemo(() => {
    // Commands read the stores themselves; a new state means new answers.
    void state;
    void [documents, edits, tool, organize, redact, recognise, exports, form, signatures];
    void [recent, settings, updates];
    return (id) => {
      const command = getCommand(id);
      const shortcut = shortcutOf(command, os);
      const reason = unavailableReason(command);
      const news = command.news?.();
      return {
        id,
        name: news ? t(`news.${news.key}`, news) : t(`name.${id}`),
        note: news ? t('news.mark') : undefined,
        keys: shortcut && formatShortcut(shortcut, os),
        reason: reason ? t(`reason.${reason}`) : undefined,
        isCurrent: command.isCurrent?.(),
        workspace: command.workspace,
      };
    };
  }, [
    t,
    os,
    state,
    documents,
    edits,
    tool,
    organize,
    redact,
    recognise,
    exports,
    form,
    signatures,
    recent,
    settings,
    updates,
  ]);
}
