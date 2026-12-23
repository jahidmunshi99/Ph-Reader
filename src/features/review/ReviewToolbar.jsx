/**
 * @file The toolbar of the Review workspace (S07): marks for words, comments, text boxes, drawing,
 * shapes and stamps.
 */
import {
  ArrowUpRight,
  ChevronDown,
  Circle,
  Highlighter,
  Minus,
  PanelRight,
  PenLine,
  Shapes,
  Square,
  Stamp,
  StickyNote,
  Strikethrough,
  Type,
  Underline,
} from 'lucide-react';
import {
  Button,
  Menu,
  MenuItem,
  MenuTrigger,
  Popover,
  Separator,
  ToggleButton,
  Toolbar,
} from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { IconToggle } from '../../components/common/Choice.jsx';
import { Tooltip } from '../../components/common/Tooltip.jsx';
import { STAMPS, toggleStream, useReviewStore } from '../../stores/review-store.js';
import { openPanel, useWindowStore } from '../../stores/window-store.js';
import { classNames } from '../../utils/class-names.js';
import { startTool } from './review-actions.js';

/** @typedef {import('lucide-react').LucideIcon} LucideIcon */

const SHAPES = /** @type {const} */ ([
  { id: 'rectangle', icon: Square },
  { id: 'ellipse', icon: Circle },
  { id: 'line', icon: Minus },
  { id: 'arrow', icon: ArrowUpRight },
]);

/**
 * Draws the tools.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The document.
 * @returns {import('react').JSX.Element} The tools.
 */
export function ReviewToolbar({ document }) {
  const { t } = useTranslation();
  const view = useCommandView();
  const tool = useReviewStore((state) => state.tool);
  const stamp = useReviewStore((state) => state.stamp);
  const isOpen = useIsStreamShown();
  const shape = SHAPES.find(({ id }) => id === tool);
  const reason = view('highlight').reason;
  return (
    <>
      <Toolbar aria-label={t('review.toolbar')} className="flex items-center gap-1 compact:gap-2">
        <Tool id="highlight" icon={Highlighter} />
        <Tool id="underline" icon={Underline} />
        <Tool id="strikeThrough" icon={Strikethrough} />
        <Tool id="stickyNote" icon={StickyNote} words={t('review.commentTool')} />
        <Separator orientation="vertical" className="h-5 w-px bg-line-divider" />
        <Tool id="textBox" icon={Type} />
        <Tool id="drawing" icon={PenLine} />
        <ToolMenu
          name={shape ? view(shape.id).name : t('review.shapes')}
          icon={shape?.icon ?? Shapes}
          isOn={Boolean(shape)}
          reason={reason}
          options={SHAPES.map(({ id, icon }) => ({ id, icon, label: view(id).name }))}
          onChoose={runCommand}
        />
        <ToolMenu
          name={
            tool === 'stamp'
              ? t('review.stampTool', { word: t(`review.stamp.${stamp}`) })
              : t('review.stamps')
          }
          icon={Stamp}
          isOn={tool === 'stamp'}
          reason={reason}
          options={STAMPS.map((id) => ({ id, label: t(`review.stamp.${id}`) }))}
          onChoose={(id) => {
            const word = STAMPS.find((item) => item === id);
            if (word) startTool('stamp', word);
          }}
        />
      </Toolbar>
      <div className="ml-auto flex shrink-0 items-center gap-3">
        <p className="text-secondary">
          {t('review.page', { page: document.view.page, count: document.pageCount })}
        </p>
        <IconToggle
          name={t('review.stream')}
          icon={PanelRight}
          isOn={isOpen}
          onChange={() => {
            // The comments give way to another panel; the button brings them back.
            if (useWindowStore.getState().panel !== null) {
              openPanel(null);
              useReviewStore.setState({ isStreamOpen: true });
            } else {
              toggleStream();
            }
          }}
        />
      </div>
    </>
  );
}

/**
 * Tells if the comments are shown beside the pages. There is only one right panel at a time.
 *
 * @returns {boolean} True in Review, when nothing else is there.
 */
export function useIsStreamShown() {
  const isReview = useWindowStore((state) => state.workspace === 'review');
  const panel = useWindowStore((state) => state.panel);
  const isStreamOpen = useReviewStore((state) => state.isStreamOpen);
  return isReview && isStreamOpen && panel === null;
}

const TOOL =
  'focus-ring inline-flex h-8 shrink-0 items-center justify-center gap-2 rounded-control border border-transparent px-1.75 whitespace-nowrap ';
const TOOL_ON = 'border-accent-base bg-accent-soft text-accent-base';

/**
 * A button that takes a tool or puts it away.
 *
 * @param {object} props
 * @param {string} props.id The command.
 * @param {LucideIcon} props.icon Its icon.
 * @param {string} [props.words] Words beside the icon.
 * @returns {import('react').JSX.Element} The button.
 */
function Tool({ id, icon: Icon, words }) {
  const { name, keys, reason, isCurrent } = useCommandView()(id);
  return (
    <Tooltip text={name} detail={reason ?? keys}>
      <ToggleButton
        aria-label={words ? undefined : name}
        aria-disabled={reason ? true : undefined}
        isSelected={Boolean(isCurrent)}
        onChange={() => runCommand(id)}
        className={classNames(
          TOOL,
          reason ? 'text-tertiary' : isCurrent ? TOOL_ON : 'data-hovered:bg-surface-hover',
        )}
      >
        <Icon size={16} aria-hidden="true" />
        {words && <span className="font-medium">{words}</span>}
      </ToggleButton>
    </Tooltip>
  );
}

/**
 * A button that opens a list of tools of one sort.
 *
 * @param {object} props
 * @param {string} props.name What it is for, or the tool that is in use.
 * @param {LucideIcon} props.icon Its icon.
 * @param {boolean} props.isOn Whether one of them is in use.
 * @param {string | undefined} props.reason Why they cannot be used.
 * @param {{ id: string, label: string, icon?: LucideIcon }[]} props.options The tools.
 * @param {(id: string) => void} props.onChoose Takes one.
 * @returns {import('react').JSX.Element} The button with its list.
 */
function ToolMenu({ name, icon: Icon, isOn, reason, options, onChoose }) {
  return (
    <MenuTrigger>
      <Tooltip text={name} detail={reason}>
        <Button
          aria-label={name}
          isDisabled={Boolean(reason)}
          className={classNames(
            TOOL,
            reason ? 'text-tertiary' : isOn ? TOOL_ON : 'data-hovered:bg-surface-hover',
          )}
        >
          <Icon size={16} aria-hidden="true" />
          <ChevronDown size={12} aria-hidden="true" />
        </Button>
      </Tooltip>
      <Popover
        offset={4}
        className="min-w-44 rounded-notification border border-line-divider bg-surface-raised p-1 shadow-popover"
      >
        <Menu className="outline-none" onAction={(key) => onChoose(String(key))}>
          {options.map(({ id, label, icon: Sign }) => (
            <MenuItem
              key={id}
              id={id}
              className="flex min-h-7.5 items-center gap-2.5 rounded-control px-3 text-primary outline-none data-focused:bg-accent-soft"
            >
              {Sign && <Sign size={16} aria-hidden="true" />}
              {label}
            </MenuItem>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}
