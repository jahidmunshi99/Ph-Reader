/**
 * @file The toolbar of a document, the same in every workspace: file, pages, zoom and how the pages
 * are placed. Every control runs a command of the menus. In a small window the last ones are in the
 * menu "More tools".
 */
import {
  ChevronDown,
  CircleArrowDown,
  CircleArrowUp,
  CircleMinus,
  CirclePlus,
  Columns2,
  Ellipsis,
  GalleryVertical,
  Hand,
  MousePointer2,
  MoveHorizontal,
  PanelLeft,
  PanelTop,
  Paperclip,
  Printer,
  RectangleVertical,
  Redo2,
  RotateCw,
  Save,
  Search,
  Star,
  Undo2,
} from 'lucide-react';
import { useState } from 'react';
import {
  Button,
  Input,
  Menu,
  MenuItem,
  MenuTrigger,
  Popover,
  TextField,
  Toolbar,
} from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { IconButton } from '../../components/common/Button.jsx';
import { IconToggle, SegmentedChoice } from '../../components/common/Choice.jsx';
import { CommandItem } from '../../components/common/CommandItem.jsx';
import { StarToggle } from '../../components/common/StarToggle.jsx';
import { Tooltip } from '../../components/common/Tooltip.jsx';
import { useDocumentsStore } from '../../stores/documents-store.js';
import { withViewer } from './reader-actions.js';

/** @typedef {import('../../stores/documents-store.js').OpenDocument} OpenDocument */

const TOOLS = /** @type {const} */ ([
  { value: 'select', command: 'selectTool', icon: MousePointer2 },
  { value: 'hand', command: 'handTool', icon: Hand },
]);

const LAYOUTS = /** @type {const} */ ([
  { value: 'single', command: 'singlePage', icon: RectangleVertical },
  { value: 'continuous', command: 'continuous', icon: GalleryVertical },
  { value: 'two', command: 'twoPages', icon: Columns2 },
]);

/** Zoom factors to choose from, besides the rules. */
const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 4];

/** Commands without a button in a small window. */
const MORE = ['undo', 'redo', 'rotateView', 'focusColumn', 'documentPanel'];

const POPOVER =
  'min-w-44 rounded-notification border border-line-divider bg-surface-raised p-1 shadow-popover';
const ITEM =
  'flex min-h-7.5 items-center rounded-control px-3 text-primary outline-none data-focused:bg-accent-soft';

/**
 * Draws the tools of a document that can be seen.
 *
 * @param {object} props
 * @param {OpenDocument} props.document The document.
 * @returns {import('react').JSX.Element} The tools.
 */
export function ReadToolbar({ document }) {
  const { t } = useTranslation();
  const tool = useDocumentsStore((state) => state.tool);
  return (
    <Toolbar
      aria-label={t('reader.toolbar')}
      className="flex min-w-0 flex-1 items-center gap-0.5 compact:gap-1"
    >
      <CommandToggle id="navigator" icon={PanelLeft} />
      <Line />
      <CommandButton id="save" icon={Save} />
      <StarButton />
      <CommandButton id="print" icon={Printer} />
      <span className="contents max-compact:hidden">
        <Line />
        <CommandButton id="undo" icon={Undo2} />
        <CommandButton id="redo" icon={Redo2} />
      </span>
      <CommandButton id="find" icon={Search} />
      <span className="ml-auto max-compact:hidden" />
      <CommandButton id="previousPage" icon={CircleArrowUp} />
      <CommandButton id="nextPage" icon={CircleArrowDown} />
      <PageField document={document} />
      <Line />
      <CommandChoice name={t('reader.tool')} options={TOOLS} value={tool} />
      <Line />
      <CommandButton id="zoomOut" icon={CircleMinus} />
      <CommandButton id="zoomIn" icon={CirclePlus} />
      <ZoomMenu scale={document.view.scale} />
      <Line />
      <CommandButton id="fitWidth" icon={MoveHorizontal} />
      <LayoutMenu layout={document.view.layout} />
      <span className="contents max-compact:hidden">
        <CommandButton id="rotateView" icon={RotateCw} />
        <CommandToggle id="focusColumn" icon={PanelTop} />
        <span className="ml-auto" />
        <CommandToggle id="documentPanel" icon={Paperclip} />
      </span>
      <span className="contents compact:hidden">
        <CommandMenu name={t('reader.more')} commands={MORE}>
          <Ellipsis size={18} aria-hidden="true" />
        </CommandMenu>
      </span>
    </Toolbar>
  );
}

/**
 * A thin line between groups.
 *
 * @returns {import('react').JSX.Element} The line.
 */
function Line() {
  return <span className="mx-1 h-5.5 shrink-0 border-l border-line-divider compact:mx-1.5" />;
}

/**
 * The star of the document. Where it cannot have one, the button says why.
 *
 * @returns {import('react').JSX.Element} The button.
 */
function StarButton() {
  const { name, reason, isCurrent } = useCommandView()('star');
  if (reason) return <IconButton size="large" name={name} icon={Star} unavailableReason={reason} />;
  return <StarToggle name={name} isOn={Boolean(isCurrent)} onChange={() => runCommand('star')} />;
}

/**
 * How the pages are placed: one, all below each other, or two.
 *
 * @param {object} props
 * @param {OpenDocument['view']['layout']} props.layout The way that is used.
 * @returns {import('react').JSX.Element} The button with its menu.
 */
function LayoutMenu({ layout }) {
  const { t } = useTranslation();
  const view = useCommandView();
  const chosen = LAYOUTS.find(({ value }) => value === layout) ?? LAYOUTS[0];
  return (
    <CommandMenu
      name={t('reader.layout', { name: view(chosen.command).name })}
      commands={LAYOUTS.map(({ command }) => command)}
    >
      <chosen.icon size={18} aria-hidden="true" />
      <ChevronDown size={14} aria-hidden="true" />
    </CommandMenu>
  );
}

/**
 * A button that opens a menu with some commands.
 *
 * @param {object} props
 * @param {string} props.name Spoken name of the button and the menu.
 * @param {readonly string[]} props.commands The commands.
 * @param {import('react').ReactNode} props.children The icon.
 * @returns {import('react').JSX.Element} The button with its menu.
 */
function CommandMenu({ name, commands, children }) {
  const view = useCommandView();
  return (
    <MenuTrigger>
      <Tooltip text={name}>
        <Button
          aria-label={name}
          className="focus-ring state-overlay flex h-8 shrink-0 items-center gap-1 rounded-control px-1.75"
        >
          {children}
        </Button>
      </Tooltip>
      <Popover offset={4} className={POPOVER}>
        <Menu aria-label={name} className="outline-none">
          {commands.map((id) => (
            <CommandItem key={id} command={view(id)} onRun={() => runCommand(id)} />
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

/**
 * An icon that runs a command.
 *
 * @param {object} props
 * @param {string} props.id The command.
 * @param {import('lucide-react').LucideIcon} props.icon The icon.
 * @returns {import('react').JSX.Element} The button.
 */
function CommandButton({ id, icon }) {
  const { name, keys, reason } = useCommandView()(id);
  return (
    <IconButton
      size="large"
      name={name}
      icon={icon}
      shortcut={keys}
      unavailableReason={reason}
      onPress={() => runCommand(id)}
    />
  );
}

/**
 * A button that shows and hides something.
 *
 * @param {object} props
 * @param {string} props.id The command.
 * @param {import('lucide-react').LucideIcon} props.icon The icon.
 * @returns {import('react').JSX.Element} The button.
 */
function CommandToggle({ id, icon }) {
  const { name, isCurrent } = useCommandView()(id);
  return (
    <IconToggle name={name} icon={icon} isOn={Boolean(isCurrent)} onChange={() => runCommand(id)} />
  );
}

/**
 * Icons of which one is chosen; each runs a command.
 *
 * @param {object} props
 * @param {string} props.name Spoken name of the group.
 * @param {readonly { value: string, command: string, icon: import('lucide-react').LucideIcon }[]} props.options
 *   The choices.
 * @param {string} props.value The chosen one.
 * @returns {import('react').JSX.Element} The group.
 */
function CommandChoice({ name, options, value }) {
  const view = useCommandView();
  return (
    <SegmentedChoice
      isPlain
      name={name}
      value={value}
      options={options.map(({ value, command, icon }) => ({
        value,
        icon,
        label: view(command).name,
      }))}
      onChange={(next) => {
        const option = options.find((item) => item.value === next);
        if (option) runCommand(option.command);
      }}
    />
  );
}

/**
 * The zoom in per cent, which opens a list of others.
 *
 * @param {object} props
 * @param {number} props.scale The factor that is shown.
 * @returns {import('react').JSX.Element} The button with its menu.
 */
function ZoomMenu({ scale }) {
  const { t } = useTranslation();
  const view = useCommandView();
  const percent = t('reader.percent', { value: Math.round(scale * 100) });
  return (
    <MenuTrigger>
      <Button
        aria-label={t('reader.zoom', { percent })}
        className="focus-ring state-surface-raised mx-1 flex min-h-8 min-w-20 shrink-0 items-center justify-center gap-1.5 rounded-control border border-line-control px-2"
      >
        {percent}
        <ChevronDown size={14} aria-hidden="true" />
      </Button>
      <Popover offset={4} className={POPOVER}>
        <Menu
          className="outline-none"
          onAction={(key) => {
            if (typeof key === 'number') withViewer((viewer) => viewer.setZoom(key));
            else runCommand(key);
          }}
        >
          {['fitWidth', 'fitPage'].map((id) => (
            <MenuItem key={id} id={id} className={ITEM}>
              {view(id).name}
            </MenuItem>
          ))}
          {ZOOMS.map((zoom) => (
            <MenuItem key={zoom} id={zoom} className={ITEM}>
              {t('reader.percent', { value: zoom * 100 })}
            </MenuItem>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

/**
 * The page number, which can be typed. Enter goes there; a wrong number is put back.
 *
 * @param {object} props
 * @param {OpenDocument} props.document The document.
 * @returns {import('react').JSX.Element} The field.
 */
function PageField({ document }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(/** @type {string | null} */ (null));
  const { pageCount, view } = document;
  const go = () => {
    const page = Number.parseInt(draft ?? '', 10);
    if (page >= 1 && page <= pageCount) withViewer((viewer) => viewer.showPage(page));
    setDraft(null);
  };
  return (
    <div className="ml-1 flex shrink-0 items-center gap-2 text-secondary">
      <TextField
        aria-label={t('reader.pageOf', { count: pageCount })}
        value={draft ?? String(view.page)}
        onChange={setDraft}
        onBlur={go}
      >
        <Input
          inputMode="numeric"
          onFocus={(event) => event.target.select()}
          onKeyDown={(event) => {
            if (event.key === 'Enter') go();
            else if (event.key === 'Escape') setDraft(null);
          }}
          style={{ width: `${Math.max(2, String(pageCount).length) + 2}ch` }}
          className="min-h-8 rounded-control border border-line-control bg-surface-raised text-center font-semibold text-primary outline-2 -outline-offset-1 outline-transparent data-focused:border-accent-base data-focused:outline-accent-base"
        />
      </TextField>
      <span aria-hidden="true">{t('reader.pageCount', { count: pageCount })}</span>
    </div>
  );
}
