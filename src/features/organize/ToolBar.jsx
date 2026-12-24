/**
 * @file The bar of a tool of Organize while it is in use. It takes the place of the toolbar until the
 * person agrees or cancels.
 */
import {
  ChevronDown,
  Crop,
  Droplets,
  Hash,
  ImagePlus,
  Maximize,
  PanelTop,
  RotateCcw,
  X,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import {
  Button as AriaButton,
  Dialog,
  DialogTrigger,
  Popover,
  Toolbar,
} from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { Button, IconButton } from '../../components/common/Button.jsx';
import { Checkbox, SegmentedChoice } from '../../components/common/Choice.jsx';
import { NumberField, Select, Slider, TextField } from '../../components/common/Field.jsx';
import { ColorMenu, FontSelect, SizeSelect } from '../../components/common/TextLook.jsx';
import { MILLIMETRE, SHORTEST } from '../../services/pdf/cropping.js';
import { writePageRanges } from '../../services/pdf/page-ranges.js';
import { foreignIn, isEmpty, numberOf, upright } from '../../services/stamps/layout.js';
import { NUMBER_FORMATS } from '../../services/stamps/settings.js';
import { changeDraft, changeTool, useOrganizeStore } from '../../stores/organize-store.js';
import { PEN_COLORS } from '../../stores/review-store.js';
import { withViewer } from '../reader/reader-actions.js';
import { Line } from '../reader/ReadToolbar.jsx';
import { orderOf } from './organize-actions.js';
import {
  applyCrop,
  applyStamp,
  choosePicture,
  endTool,
  fitCrop,
  pagesOfTool,
  resetCrop,
} from './organize-tools.js';

/**
 * @typedef {import('../../stores/organize-store.js').CropTool} CropTool
 * @typedef {import('../../stores/organize-store.js').StampTool} StampTool
 * @typedef {import('../../stores/documents-store.js').OpenDocument} OpenDocument
 */

const ICONS = { crop: Crop, header: PanelTop, numbers: Hash, watermark: Droplets };
/** The weakest watermark that can still be seen. */
const FAINTEST = 0.05;

/**
 * Draws the bar.
 *
 * @param {object} props
 * @param {OpenDocument} props.document The document.
 * @param {CropTool | StampTool} props.tool The tool in use.
 * @returns {import('react').JSX.Element} The bar.
 */
export function ToolBar({ document, tool }) {
  const { t } = useTranslation();
  const bar = useRef(/** @type {HTMLDivElement | null} */ (null));
  const chosen = useOrganizeStore((state) => state.chosen[document.id]?.pages);
  const order = orderOf(document);
  const positions = positionsOf(tool, order, chosen);
  const kind = tool.kind === 'crop' ? 'crop' : tool.draft.kind;
  const Icon = ICONS[kind];

  useEffect(() => {
    // The button that took the tool is gone.
    bar.current?.focus();
    const stop = new AbortController();
    window.addEventListener(
      'keydown',
      (event) => {
        // Fields and lists that are open use Esc for themselves.
        const isOpen = window.document.querySelector(
          '[data-trigger="DialogTrigger"], [data-trigger="Select"]',
        );
        if (event.key === 'Escape' && !event.defaultPrevented && !isOpen) endTool();
      },
      { signal: stop.signal },
    );
    return () => {
      stop.abort();
      if (window.document.activeElement === window.document.body) {
        withViewer((viewer) => viewer.focus());
      }
    };
  }, [kind]);

  const done =
    tool.kind === 'stamp'
      ? t(tool.isNew ? 'organize.add' : 'organize.change')
      : positions === null
        ? t('organize.crop.all')
        : positions.length === 1
          ? t('organize.crop.one', { pages: positions[0] })
          : t('organize.crop.some', { count: positions.length });
  const sign = tool.kind === 'stamp' ? foreignIn(tool.draft) : null;
  const reason =
    tool.kind === 'crop'
      ? undefined
      : sign
        ? t('review.foreignSign', { sign })
        : isEmpty(tool.draft)
          ? t('organize.nothingThere')
          : undefined;
  return (
    <div
      ref={bar}
      role="group"
      aria-label={t(`organize.${kind}.title`)}
      tabIndex={-1}
      className="flex min-w-0 flex-1 items-center outline-none"
    >
      <Icon size={18} aria-hidden="true" className="ml-1.5 shrink-0 text-accent-base" />
      <h1 className="shrink-0 px-2 text-title-s font-bold whitespace-nowrap">
        {t(`organize.${kind}.title`)}
      </h1>
      <Line />
      <Toolbar
        aria-label={t(`organize.${kind}.title`)}
        className="flex min-w-0 flex-1 items-center gap-2 wide:gap-2.5"
      >
        {tool.kind === 'crop' ? (
          <CropControls tool={tool} />
        ) : tool.draft.kind === 'header' ? (
          <HeaderControls draft={tool.draft} />
        ) : tool.draft.kind === 'numbers' ? (
          <NumbersControls draft={tool.draft} count={order.length} />
        ) : (
          <WatermarkControls draft={tool.draft} />
        )}
        <PagesSelect tool={tool} order={order} chosen={chosen} />
        {tool.kind === 'stamp' && tool.draft.kind !== 'watermark' && (
          <span className="max-wide:hidden">
            <NotOnFirst isOn={tool.draft.skipsFirst} />
          </span>
        )}
      </Toolbar>
      <div className="ml-2 flex shrink-0 items-center gap-2">
        <span className="max-wide:hidden">
          <Button onPress={endTool}>{t('organize.cancel')}</Button>
        </span>
        <span className="wide:hidden">
          <IconButton size="large" name={t('organize.cancel')} icon={X} onPress={endTool} />
        </span>
        <Button
          look="primary"
          unavailableReason={reason}
          onPress={() => (tool.kind === 'crop' ? void applyCrop() : applyStamp())}
        >
          {done}
        </Button>
      </div>
    </div>
  );
}

/**
 * Finds where the pages of a tool are.
 *
 * @param {CropTool | StampTool} tool The tool.
 * @param {import('../../services/pdf/page-order.js').Order} order All pages.
 * @param {number[]} [chosen] The chosen pages.
 * @returns {number[] | null} The positions, or null for all pages.
 */
function positionsOf(tool, order, chosen) {
  const pages = pagesOfTool(tool, order, chosen);
  return pages && order.flatMap(({ page }, index) => (pages.includes(page) ? [index + 1] : []));
}

/**
 * The list of pages that a tool can work on.
 *
 * @param {object} props
 * @param {CropTool | StampTool} props.tool The tool.
 * @param {import('../../services/pdf/page-order.js').Order} props.order All pages.
 * @param {number[]} [props.chosen] The chosen pages.
 * @returns {import('react').JSX.Element} The list.
 */
function PagesSelect({ tool, order, chosen }) {
  const { t } = useTranslation();
  const positions = positionsOf({ ...tool, scope: 'chosen' }, order, chosen) ?? [];
  const pages = writePageRanges(positions);
  const label = t('organize.scope.chosen', { count: positions.length, pages });
  /** @type {import('../../components/common/Choice.jsx').Option<typeof tool.scope>[]} */
  const options = [
    { value: 'all', label: t('organize.scope.all') },
    { value: 'chosen', label },
  ];
  if (tool.kind === 'stamp' && tool.draft.pages) {
    options.unshift({ value: 'same', label: t('organize.scope.same') });
  }
  return (
    <Select
      name={t('organize.pagesFor')}
      options={options}
      value={tool.scope}
      onChange={(scope) => changeTool({ scope })}
      className="max-w-44 min-w-30"
    />
  );
}

/**
 * Controls that stand in the bar when the window is wide, and open from a button when it is not.
 *
 * @param {object} props
 * @param {string} props.name The words on the button.
 * @param {import('react').ReactNode} props.children The controls.
 * @returns {import('react').JSX.Element} Both.
 */
function Roomy({ name, children }) {
  return (
    <>
      <span className="contents max-wide:hidden">{children}</span>
      <span className="wide:hidden">
        <More name={name}>{children}</More>
      </span>
    </>
  );
}

/**
 * A button that opens more controls below it.
 *
 * @param {object} props
 * @param {string} props.name The words on the button.
 * @param {import('react').ReactNode} props.children The controls.
 * @returns {import('react').JSX.Element} The button.
 */
function More({ name, children }) {
  return (
    <DialogTrigger>
      <AriaButton className="focus-ring flex min-h-8 shrink-0 items-center gap-2 rounded-control border border-line-control bg-surface-raised px-2.5 whitespace-nowrap data-hovered:bg-surface-hover">
        {name}
        <ChevronDown size={16} aria-hidden="true" />
      </AriaButton>
      <Popover
        offset={4}
        className="rounded-notification border border-line-divider bg-surface-raised p-3 shadow-popover"
      >
        <Dialog
          aria-label={name}
          className="flex flex-col items-start gap-2.5 outline-none [&_label]:min-w-24"
        >
          {children}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}

/**
 * The controls of the crop tool.
 *
 * @param {object} props
 * @param {CropTool} props.tool The tool.
 * @returns {import('react').JSX.Element} The controls.
 */
function CropControls({ tool: { whole, turns, margins } }) {
  const { t } = useTranslation();
  const { width, height } = upright({ box: whole, turns });
  const sides = /** @type {const} */ ([
    ['top', height - margins.bottom],
    ['bottom', height - margins.top],
    ['left', width - margins.right],
    ['right', width - margins.left],
  ]);
  return (
    <>
      <Roomy name={t('organize.margins')}>
        {sides.map(([side, most]) => (
          <NumberField
            key={side}
            isInline
            label={t(`organize.crop.${side}`)}
            unit={t('organize.millimetre')}
            value={margins[side] / MILLIMETRE}
            least={0}
            most={Math.floor(((most - SHORTEST) / MILLIMETRE) * 10) / 10}
            onChange={(value) =>
              changeTool({ margins: { ...margins, [side]: value * MILLIMETRE } })
            }
          />
        ))}
      </Roomy>
      <Line />
      <span className="contents max-wide:hidden">
        <Button look="quiet" icon={Maximize} onPress={() => void fitCrop()}>
          {t('organize.crop.fit')}
        </Button>
        <Button look="quiet" icon={RotateCcw} onPress={resetCrop}>
          {t('organize.crop.reset')}
        </Button>
      </span>
      <span className="contents wide:hidden">
        <IconButton
          size="large"
          name={t('organize.crop.fit')}
          icon={Maximize}
          onPress={() => void fitCrop()}
        />
        <IconButton
          size="large"
          name={t('organize.crop.reset')}
          icon={RotateCcw}
          onPress={resetCrop}
        />
      </span>
      <Line />
    </>
  );
}

/**
 * Font, size and colour.
 *
 * @param {object} props
 * @param {import('../../services/stamps/settings.js').Header
 *   | import('../../services/stamps/settings.js').Numbers} props.draft What is being made.
 * @returns {import('react').JSX.Element} The controls.
 */
function Letters({ draft }) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-2">
      <FontSelect value={draft.font} onChange={(font) => changeDraft({ font })} />
      <SizeSelect value={draft.size} onChange={(size) => changeDraft({ size })} />
      <ColorMenu
        name={t('review.color')}
        colors={PEN_COLORS}
        value={draft.color}
        onChange={(color) => changeDraft({ color })}
      />
    </div>
  );
}

/**
 * How far the words are from the edge.
 *
 * @param {object} props
 * @param {import('../../services/stamps/settings.js').Header} props.draft The header and footer.
 * @returns {import('react').JSX.Element} The fields.
 */
function Distances({ draft }) {
  const { t } = useTranslation();
  const field = (/** @type {'marginX' | 'marginY'} */ key, /** @type {string} */ label) => (
    <NumberField
      isInline
      label={label}
      unit={t('organize.millimetre')}
      value={draft[key] / MILLIMETRE}
      least={0}
      most={100}
      onChange={(value) => changeDraft({ [key]: value * MILLIMETRE })}
    />
  );
  return (
    <>
      {field('marginX', t('organize.header.sides'))}
      {field('marginY', t('organize.header.edges'))}
    </>
  );
}

/**
 * Leaves out the first page.
 *
 * @param {object} props
 * @param {boolean} props.isOn Whether it is left out.
 * @returns {import('react').JSX.Element} The checkbox.
 */
function NotOnFirst({ isOn }) {
  const { t } = useTranslation();
  return (
    <Checkbox isChecked={isOn} onChange={(skipsFirst) => changeDraft({ skipsFirst })}>
      <span className="whitespace-nowrap">{t('organize.notOnFirst')}</span>
    </Checkbox>
  );
}

/**
 * The controls of the header and footer.
 *
 * @param {object} props
 * @param {import('../../services/stamps/settings.js').Header} props.draft What is being made.
 * @returns {import('react').JSX.Element} The controls.
 */
function HeaderControls({ draft }) {
  const { t } = useTranslation();
  return (
    <>
      <span className="contents max-wide:hidden">
        <Letters draft={draft} />
        <Line />
        <More name={t('organize.margins')}>
          <Distances draft={draft} />
        </More>
      </span>
      <span className="wide:hidden">
        <More name={t('organize.header.look')}>
          <Letters draft={draft} />
          <Distances draft={draft} />
          <NotOnFirst isOn={draft.skipsFirst} />
        </More>
      </span>
    </>
  );
}

/**
 * The controls of the page numbers.
 *
 * @param {object} props
 * @param {import('../../services/stamps/settings.js').Numbers} props.draft What is being made.
 * @param {number} props.count All pages.
 * @returns {import('react').JSX.Element} The controls.
 */
function NumbersControls({ draft, count }) {
  const { t } = useTranslation();
  const start = (
    <NumberField
      isInline
      label={t('organize.numbers.start')}
      value={draft.start}
      least={0}
      most={99_999}
      onChange={(value) => changeDraft({ start: Math.round(value) })}
    />
  );
  return (
    <>
      <span aria-hidden="true" className="shrink-0 text-secondary max-wide:hidden">
        {t('organize.numbers.looks')}
      </span>
      <Select
        name={t('organize.numbers.looks')}
        options={NUMBER_FORMATS.map((format) => ({
          value: format,
          label: numberOf({ format, start: draft.start }, 1, count),
        }))}
        value={draft.format}
        onChange={(format) => changeDraft({ format })}
        className="min-w-28"
      />
      <span className="contents max-wide:hidden">
        {start}
        <Line />
        <Letters draft={draft} />
        <Line />
      </span>
      <span className="wide:hidden">
        <More name={t('organize.numbers.more')}>
          {start}
          <Letters draft={draft} />
          <NotOnFirst isOn={draft.skipsFirst} />
        </More>
      </span>
    </>
  );
}

/**
 * The controls of the watermark.
 *
 * @param {object} props
 * @param {import('../../services/stamps/settings.js').Watermark} props.draft What is being made.
 * @returns {import('react').JSX.Element} The controls.
 */
function WatermarkControls({ draft }) {
  const { t } = useTranslation();
  const isText = draft.source === 'text';
  const kind = (
    <SegmentedChoice
      name={t('organize.watermark.kind')}
      options={[
        { value: 'text', label: t('organize.watermark.text') },
        { value: 'picture', label: t('organize.watermark.picture') },
      ]}
      value={draft.source}
      onChange={(source) => {
        if (source === 'text') changeDraft({ source });
        else if (draft.image) changeDraft({ source });
        else void choosePicture();
      }}
    />
  );
  return (
    <>
      <span className="contents max-wide:hidden">{kind}</span>
      {isText ? (
        <div className="w-28 shrink-0">
          <TextField
            label={t('organize.watermark.words')}
            isLabelHidden
            value={draft.text}
            onChange={(text) => changeDraft({ text })}
          />
        </div>
      ) : (
        <Button icon={ImagePlus} onPress={() => void choosePicture()}>
          {t('organize.watermark.choose')}
        </Button>
      )}
      <Roomy name={t('organize.watermark.look')}>
        <span className="wide:hidden">{kind}</span>
        {isText && (
          <ColorMenu
            name={t('review.color')}
            colors={PEN_COLORS}
            value={draft.color}
            onChange={(color) => changeDraft({ color })}
          />
        )}
        <Slider
          label={t('organize.watermark.strength')}
          value={draft.opacity}
          least={FAINTEST}
          onChange={(opacity) => changeDraft({ opacity })}
        />
        <NumberField
          isInline
          label={t('organize.watermark.angle')}
          unit={t('organize.watermark.degree')}
          value={draft.angle}
          least={-180}
          most={180}
          onChange={(angle) => changeDraft({ angle: Math.round(angle) })}
        />
        <span className="max-wide:hidden">
          <Line />
        </span>
        <Select
          name={t('organize.watermark.order')}
          options={[
            { value: 'behind', label: t('organize.watermark.behind') },
            { value: 'front', label: t('organize.watermark.front') },
          ]}
          value={draft.isBehind ? 'behind' : 'front'}
          onChange={(order) => changeDraft({ isBehind: order === 'behind' })}
          className="min-w-38"
        />
      </Roomy>
    </>
  );
}
