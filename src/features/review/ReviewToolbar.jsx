/**
 * @file The toolbar of the Review workspace (S07): marks for words, comments, text boxes, drawing,
 * shapes and stamps.
 */
import {
  ArrowUpRight,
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
import { Separator, Toolbar } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { IconToggle } from '../../components/common/Choice.jsx';
import { ToolButton, ToolMenu } from '../../components/common/ToolButton.jsx';
import { STAMPS, toggleStream, useReviewStore } from '../../stores/review-store.js';
import { openPanel, useWindowStore } from '../../stores/window-store.js';
import { startTool } from './review-actions.js';

/** The shapes, also for Edit. */
export const SHAPES = /** @type {const} */ ([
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

/**
 * A button that takes a tool or puts it away.
 *
 * @param {object} props
 * @param {string} props.id The command.
 * @param {import('lucide-react').LucideIcon} props.icon Its icon.
 * @param {string} [props.words] Words beside the icon.
 * @returns {import('react').JSX.Element} The button.
 */
function Tool({ id, icon, words }) {
  const { name, keys, reason, isCurrent } = useCommandView()(id);
  return (
    <ToolButton
      name={name}
      icon={icon}
      words={words}
      detail={keys}
      reason={reason}
      isOn={Boolean(isCurrent)}
      onChange={() => runCommand(id)}
    />
  );
}
