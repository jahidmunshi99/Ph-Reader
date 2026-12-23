/**
 * @file The command palette: type to find any command. Commands of the current workspace come first,
 * and commands that cannot be used are listed with the reason.
 */
import { Command, X } from 'lucide-react';
import { useState } from 'react';
import {
  Autocomplete,
  Button,
  Collection,
  Dialog,
  Header,
  Input,
  ListBox,
  ListBoxItem,
  ListBoxSection,
  Modal,
  ModalOverlay,
  SearchField,
} from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { COMMANDS, runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { showDialog, useWindowStore } from '../../stores/window-store.js';
import { EXACT_LETTERS } from '../common/Field.jsx';
import { Shortcut } from '../common/Shortcut.jsx';

/** @typedef {import('../../app/commands/use-command.js').CommandView} CommandView */

/**
 * Sorts the matching commands into groups.
 *
 * @param {CommandView[]} commands All commands.
 * @param {string} query What the person typed. Every word must be in the name.
 * @param {string | null} workspace Workspace whose commands come first, or null for no scope.
 * @returns {{ id: 'here' | 'others' | 'unavailable', items: CommandView[] }[]} Groups that are not
 *   empty.
 */
export function groupCommands(commands, query, workspace) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = commands.filter(({ name }) =>
    words.every((word) => name.toLowerCase().includes(word)),
  );
  const isHere = (/** @type {CommandView} */ item) =>
    workspace !== null && item.workspace === workspace;
  return /** @type {const} */ ([
    { id: 'here', items: matches.filter((item) => !item.reason && isHere(item)) },
    { id: 'others', items: matches.filter((item) => !item.reason && !isHere(item)) },
    { id: 'unavailable', items: matches.filter((item) => item.reason) },
  ]).filter((group) => group.items.length > 0);
}

/**
 * Draws the palette in the middle of the window when it is open. Its height stays the same, so that
 * the field does not move while the list gets shorter.
 *
 * @returns {import('react').JSX.Element} The palette.
 */
export function CommandPalette() {
  const isOpen = useWindowStore((state) => state.dialog === 'palette');
  return (
    <ModalOverlay
      isOpen={isOpen}
      isDismissable
      onOpenChange={(open) => !open && showDialog(null)}
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-2 transition-opacity duration-150 data-entering:opacity-0"
    >
      <Modal className="flex h-[min(31rem,80vh)] w-full max-w-165 flex-col overflow-hidden rounded-card border border-line-divider bg-surface-raised shadow-popover">
        <PaletteContent />
      </Modal>
    </ModalOverlay>
  );
}

/**
 * The field and the list. A separate part, so that every opening starts empty.
 *
 * @returns {import('react').JSX.Element} The content of the palette.
 */
function PaletteContent() {
  const { t } = useTranslation();
  const view = useCommandView();
  const workspace = useWindowStore((state) => state.workspace);
  const [query, setQuery] = useState('');
  const [isScoped, setIsScoped] = useState(workspace !== 'home');
  const place = view(`workspace.${workspace}`).name;
  const groups = groupCommands(
    COMMANDS.filter(({ id }) => id !== 'commandPalette').map(({ id }) => view(id)),
    query,
    isScoped ? workspace : null,
  );
  const titles = {
    here: t('palette.here', { name: place }),
    others: t('palette.others'),
    unavailable: t('palette.unavailable'),
  };

  return (
    <Dialog aria-label={t('palette.title')} className="flex min-h-0 flex-1 flex-col outline-none">
      <Autocomplete inputValue={query} onInputChange={setQuery}>
        <SearchField
          aria-label={t('palette.title')}
          autoFocus
          className="flex items-center gap-2.5 border-b border-line-divider px-4 py-3"
          onKeyDown={(event) => {
            if (event.key === 'Backspace' && query === '') setIsScoped(false);
            else if (event.key === 'Escape') showDialog(null);
            else event.continuePropagation();
          }}
        >
          <Command size={16} aria-hidden="true" className="text-accent-base" />
          {isScoped && (
            <Button
              slot={null}
              aria-label={t('palette.removeScope', { name: place })}
              onPress={() => setIsScoped(false)}
              className="focus-ring flex min-h-6 items-center gap-1 rounded-full bg-accent-soft px-2.5 text-small font-semibold text-accent-base"
            >
              {place}
              <X size={12} aria-hidden="true" />
            </Button>
          )}
          <Input
            {...EXACT_LETTERS}
            placeholder={t('palette.placeholder')}
            className="min-w-0 flex-1 bg-transparent text-title-m font-normal outline-none placeholder:text-tertiary [&::-webkit-search-cancel-button]:hidden"
          />
          {isScoped && (
            <span className="text-small text-secondary max-compact:hidden">
              {t('palette.scopeHint')}
            </span>
          )}
        </SearchField>
        <ListBox
          aria-label={t('palette.title')}
          items={groups}
          selectionMode="none"
          onAction={(key) => {
            const id = String(key);
            if (view(id).reason) return;
            showDialog(null);
            runCommand(id);
          }}
          renderEmptyState={() => (
            <p className="p-4 text-secondary">{t('palette.nothing', { query })}</p>
          )}
          className="overflow-y-auto p-1.5 outline-none"
        >
          {(group) => (
            <ListBoxSection id={group.id}>
              <Header className="px-2.5 pt-2 pb-1 text-small font-semibold text-secondary">
                {titles[group.id]}
              </Header>
              <Collection items={group.items}>
                {(command) => (
                  <ListBoxItem
                    id={command.id}
                    textValue={command.reason ? `${command.name}, ${command.reason}` : command.name}
                    className="flex min-h-8 items-center gap-3 rounded-control px-2.5 outline-none data-focused:bg-accent-soft data-hovered:bg-surface-hover"
                  >
                    <span className={command.reason ? 'text-tertiary' : 'text-primary'}>
                      {command.name}
                    </span>
                    <span className="flex-1 text-small text-warning-base">{command.reason}</span>
                    {command.keys && !command.reason && <Shortcut keys={command.keys} />}
                  </ListBoxItem>
                )}
              </Collection>
            </ListBoxSection>
          )}
        </ListBox>
      </Autocomplete>
    </Dialog>
  );
}
