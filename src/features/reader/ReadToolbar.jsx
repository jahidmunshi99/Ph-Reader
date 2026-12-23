/**
 * @file The toolbar of the Read workspace: tool, zoom, how the pages are placed, rotation and the
 * page number. Every control runs a command of the menus.
 */
import {
  ChevronDown,
  Columns2,
  GalleryVertical,
  Hand,
  MoveHorizontal,
  PanelLeft,
  PanelRight,
  PanelTop,
  RectangleVertical,
  RotateCw,
  TextCursor,
  ZoomIn,
  ZoomOut,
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
  ToggleButton,
  Toolbar,
} from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { IconButton } from '../../components/common/Button.jsx';
import { SegmentedChoice } from '../../components/common/Choice.jsx';
import { Tooltip } from '../../components/common/Tooltip.jsx';
import { useDocumentsStore } from '../../stores/documents-store.js';
import { classNames } from '../../utils/class-names.js';
import { withViewer } from './reader-actions.js';

/** @typedef {import('../../stores/documents-store.js').OpenDocument} OpenDocument */

const TOOLS = /** @type {const} */ ([
  { value: 'hand', command: 'handTool', icon: Hand },
  { value: 'select', command: 'selectTool', icon: TextCursor },
]);

const LAYOUTS = /** @type {const} */ ([
  { value: 'single', command: 'singlePage', icon: RectangleVertical },
  { value: 'continuous', command: 'continuous', icon: GalleryVertical },
  { value: 'two', command: 'twoPages', icon: Columns2 },
]);

/** Zoom factors to choose from, besides the rules. */
const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 4];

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
    <>
      <Toolbar aria-label={t('reader.toolbar')} className="flex items-center gap-1.5">
        <CommandToggle id="navigator" icon={PanelLeft} />
        <CommandChoice name={t('reader.tool')} options={TOOLS} value={tool} />
        <CommandButton id="zoomOut" icon={ZoomOut} />
        <ZoomMenu scale={document.view.scale} />
        <CommandButton id="zoomIn" icon={ZoomIn} />
        <CommandButton id="fitWidth" icon={MoveHorizontal} />
        <CommandChoice name={t('reader.layout')} options={LAYOUTS} value={document.view.layout} />
        <CommandToggle id="focusColumn" icon={PanelTop} hasWords />
        <CommandButton id="rotateView" icon={RotateCw} />
      </Toolbar>
      <div className="ml-auto flex shrink-0 items-center gap-2">
        <PageField document={document} />
        <CommandToggle id="documentPanel" icon={PanelRight} />
      </div>
    </>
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
 * @param {boolean} [props.hasWords] Shows the name too, when there is room.
 * @returns {import('react').JSX.Element} The button.
 */
function CommandToggle({ id, icon: Icon, hasWords }) {
  const { name, isCurrent } = useCommandView()(id);
  return (
    <Tooltip text={name}>
      <ToggleButton
        aria-label={name}
        isSelected={isCurrent}
        onChange={() => runCommand(id)}
        className={classNames(
          'focus-ring inline-flex h-7.5 shrink-0 items-center justify-center gap-1.5 rounded-control border px-1.5 whitespace-nowrap data-hovered:bg-surface-hover data-selected:border-accent-base data-selected:bg-accent-soft data-selected:text-accent-base',
          hasWords ? 'border-line-control px-2' : 'border-transparent',
        )}
      >
        <Icon size={16} aria-hidden="true" />
        {hasWords && <span className="max-compact:hidden">{name}</span>}
      </ToggleButton>
    </Tooltip>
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
  const item =
    'flex min-h-7.5 items-center rounded-control px-3 text-primary outline-none data-focused:bg-accent-soft';
  return (
    <MenuTrigger>
      <Button
        aria-label={t('reader.zoom', { percent })}
        className="focus-ring state-surface-raised flex min-h-7.5 min-w-19 items-center justify-center gap-1 rounded-control border border-line-control px-2"
      >
        {percent}
        <ChevronDown size={14} aria-hidden="true" />
      </Button>
      <Popover
        offset={4}
        className="min-w-44 rounded-notification border border-line-divider bg-surface-raised p-1 shadow-popover"
      >
        <Menu
          className="outline-none"
          onAction={(key) => {
            if (typeof key === 'number') withViewer((viewer) => viewer.setZoom(key));
            else runCommand(key);
          }}
        >
          {['fitWidth', 'fitPage'].map((id) => (
            <MenuItem key={id} id={id} className={item}>
              {view(id).name}
            </MenuItem>
          ))}
          {ZOOMS.map((zoom) => (
            <MenuItem key={zoom} id={zoom} className={item}>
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
    <div className="flex items-center gap-2 text-secondary">
      <span aria-hidden="true" className="max-compact:hidden">
        {t('reader.page')}
      </span>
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
          className="min-h-7.5 rounded-control border border-line-control bg-surface-raised text-center font-semibold text-primary outline-2 -outline-offset-1 outline-transparent data-focused:border-accent-base data-focused:outline-accent-base"
        />
      </TextField>
      <span aria-hidden="true">{t('reader.pageCount', { count: pageCount })}</span>
    </div>
  );
}
