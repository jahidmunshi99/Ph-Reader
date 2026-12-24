/**
 * @file The toolbar of the Edit workspace (S08): new text, images, shapes and overlays, then the look,
 * order and place of the chosen object.
 */
import {
  Bold,
  BringToFront,
  ImagePlus,
  Italic,
  MousePointer2,
  Move,
  SendToBack,
  Shapes,
  TextCursorInput,
  Trash2,
  TriangleAlert,
  Type,
} from 'lucide-react';
import { Button, Dialog, DialogTrigger, Popover, Separator, Toolbar } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { IconButton } from '../../components/common/Button.jsx';
import { IconToggle, Swatch, Swatches } from '../../components/common/Choice.jsx';
import { NumberField, Select } from '../../components/common/Field.jsx';
import { ToolButton, ToolMenu } from '../../components/common/ToolButton.jsx';
import { Tooltip } from '../../components/common/Tooltip.jsx';
import { placeAt, placeOf } from '../../services/marks/geometry.js';
import { changeMark } from '../../stores/edits-store.js';
import {
  FILL_COLORS,
  PEN_COLORS,
  selectMark,
  takeTool,
  useReviewStore,
  WIDTHS,
} from '../../stores/review-store.js';
import { withViewer } from '../reader/reader-actions.js';
import { removeMark } from '../review/review-actions.js';
import { SHAPES } from '../review/ReviewToolbar.jsx';
import { arrange, changeLook, startObjectTool, useChosenObject } from './edit-actions.js';

/** @typedef {import('../../services/native/marks.js').Mark} Mark */

const POPOVER =
  'rounded-notification border border-line-divider bg-surface-raised p-2 shadow-popover';
const FONTS = /** @type {const} */ (['sans', 'serif', 'mono']);
const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 24, 32, 48, 72];

/**
 * Draws the tools.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The document.
 * @returns {import('react').JSX.Element} The tools.
 */
export function EditToolbar({ document: { id } }) {
  const { t } = useTranslation();
  const view = useCommandView();
  const tool = useReviewStore((state) => state.tool);
  const { object, isTop, isBottom } = useChosenObject(id);
  const shape = SHAPES.find((item) => item.id === tool);
  const { reason } = view('editText');
  return (
    <Toolbar
      aria-label={t('edit.toolbar')}
      className="flex items-center gap-1 max-wide:[&_[data-words]]:hidden wide:gap-1.5"
    >
      <ToolButton
        name={t('edit.select')}
        words={t('edit.select')}
        isRoomy
        icon={MousePointer2}
        isOn={tool === null}
        onChange={() => takeTool(null)}
      />
      <ToolButton
        name={view('editText').name}
        words={view('editText').name}
        isRoomy
        detail={t('edit.limitTitle')}
        icon={Type}
        reason={reason}
        isOn={tool === 'textBox'}
        onChange={() => runCommand('editText')}
      />
      <ToolButton
        name={view('editImages').name}
        words={t('edit.image')}
        isRoomy
        icon={ImagePlus}
        reason={reason}
        isOn={false}
        onChange={() => runCommand('editImages')}
      />
      <ToolMenu
        name={shape ? view(shape.id).name : t('edit.shape')}
        words={shape ? view(shape.id).name : t('edit.shape')}
        icon={shape?.icon ?? Shapes}
        isOn={Boolean(shape)}
        reason={reason}
        options={SHAPES.map((item) => ({ ...item, label: view(item.id).name }))}
        onChoose={(chosen) => {
          const found = SHAPES.find((item) => item.id === chosen);
          if (found) startObjectTool(found.id);
        }}
      />
      <ToolButton
        name={view('cover').name}
        words={t('edit.cover')}
        isRoomy
        detail={t('edit.coverShort')}
        icon={TriangleAlert}
        reason={reason}
        isOn={tool === 'cover'}
        onChange={() => runCommand('cover')}
        className="border-dashed border-warning-base text-warning-base"
      />
      <Look id={id} object={object} kind={object?.kind ?? tool} />
      {object && <Arrange id={id} object={object} isTop={isTop} isBottom={isBottom} />}
    </Toolbar>
  );
}

/**
 * How the chosen object looks, or what the tool in use will make.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {Mark | undefined} props.object The chosen object.
 * @param {string | null} props.kind What it is.
 * @returns {import('react').JSX.Element | null} The controls, or nothing when it has no look.
 */
function Look({ id, object, kind }) {
  const { t } = useTranslation();
  const style = useReviewStore((state) => state.objectStyle);
  const isShape = kind === 'rectangle' || kind === 'ellipse';
  const change = (/** @type {Partial<import('./edit-actions.js').ObjectStyle>} */ next) =>
    changeLook(id, object, next);
  if (kind === 'textBox') {
    const words = object ?? style;
    return (
      <>
        <Line />
        <FontSelect value={words.font} onChange={(font) => change({ font })} />
        <SizeSelect value={words.fontSize} onChange={(fontSize) => change({ fontSize })} />
        <IconToggle
          name={t('edit.bold')}
          icon={Bold}
          isOn={words.isBold}
          onChange={(isBold) => change({ isBold })}
        />
        <IconToggle
          name={t('edit.italic')}
          icon={Italic}
          isOn={words.isItalic}
          onChange={(isItalic) => change({ isItalic })}
        />
        <ColorMenu
          name={t('review.color')}
          colors={PEN_COLORS}
          value={words.color}
          onChange={(color) => change({ color })}
        />
      </>
    );
  }
  if (kind === 'cover') {
    return (
      <>
        <Line />
        <ColorMenu
          name={t('review.color')}
          colors={FILL_COLORS}
          value={object?.color ?? style.cover}
          onChange={(cover) => change({ cover })}
        />
      </>
    );
  }
  if (!isShape && kind !== 'line' && kind !== 'arrow') return null;
  const shape = object ?? style;
  return (
    <>
      <Line />
      <ColorMenu
        name={t('edit.lineColor')}
        colors={PEN_COLORS}
        value={shape.color}
        onChange={(color) => change({ color })}
        isOutline
      />
      {isShape && (
        <ColorMenu
          name={t('edit.fill')}
          colors={[null, ...FILL_COLORS]}
          value={shape.fill}
          onChange={(fill) => change({ fill })}
        />
      )}
      <Select
        name={t('review.width')}
        options={WIDTHS.map((width) => ({
          value: String(width),
          label: t(`review.widths.${width}`),
        }))}
        value={String(shape.width)}
        onChange={(width) => change({ width: Number(width) })}
        className="w-26"
      />
    </>
  );
}

/**
 * The order, place and size of the chosen object, and its end. In a small window the order is in the
 * same popover as the place.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {Mark} props.object The object.
 * @param {boolean} props.isTop Whether nothing is above it.
 * @param {boolean} props.isBottom Whether nothing is below it.
 * @returns {import('react').JSX.Element} The controls.
 */
function Arrange({ id, object, isTop, isBottom }) {
  const { t } = useTranslation();
  const order = (
    <>
      <IconButton
        size="large"
        name={t('edit.forward')}
        icon={BringToFront}
        onPress={() => arrange(id, object, 1)}
        unavailableReason={isTop ? t('edit.isTop') : undefined}
      />
      <IconButton
        size="large"
        name={t('edit.back')}
        icon={SendToBack}
        onPress={() => arrange(id, object, -1)}
        unavailableReason={isBottom ? t('edit.isBottom') : undefined}
      />
    </>
  );
  return (
    <>
      <Line />
      {object.kind === 'textBox' && (
        <IconButton
          size="large"
          name={t('review.editWords')}
          icon={TextCursorInput}
          onPress={() => selectMark(object.id, true)}
        />
      )}
      <span className="contents max-compact:hidden">{order}</span>
      <IconButton
        size="large"
        name={t('edit.remove')}
        icon={Trash2}
        onPress={() => {
          removeMark(id, object.id);
          // This button goes with the object.
          withViewer((viewer) => viewer.focus());
        }}
      />
      <DialogTrigger>
        <IconButton size="large" name={t('edit.place.title')} icon={Move} />
        <Popover offset={4} placement="bottom end" className={POPOVER}>
          <Dialog aria-label={t('edit.place.title')} className="w-60 p-2 outline-none">
            <p aria-hidden="true" className="mb-2 font-semibold">
              {t('edit.place.title')}
            </p>
            <Place id={id} object={object} />
            <div className="mt-2 flex gap-1 compact:hidden">{order}</div>
          </Dialog>
        </Popover>
      </DialogTrigger>
    </>
  );
}

/**
 * Fields for the place and size of an object.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {Mark} props.object The object.
 * @returns {import('react').JSX.Element} The fields.
 */
function Place({ id, object }) {
  const { t } = useTranslation();
  const place = placeOf(object);
  const names = /** @type {const} */ (['x', 'y', 'width', 'height']);
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {names.slice(0, object.line ? 2 : 4).map((name) => (
        <NumberField
          key={name}
          label={t(`edit.place.${name}`)}
          unit={t('edit.point')}
          value={place[name]}
          least={name === 'x' || name === 'y' ? 0 : 1}
          // The height of a text box follows from its words.
          onChange={
            object.kind === 'textBox' && name === 'height'
              ? undefined
              : (value) => changeMark(id, placeAt(object, { [name]: value }))
          }
        />
      ))}
    </div>
  );
}

/**
 * A button with a colour that opens a choice of others.
 *
 * @template {string | null} Color
 * @param {object} props
 * @param {string} props.name What the colour is for.
 * @param {readonly Color[]} props.colors The colours; null means none.
 * @param {string | null} props.value The chosen one.
 * @param {(color: Color) => void} props.onChange Called with the new choice.
 * @param {boolean} [props.isOutline] Shows it as a ring, for the colour of a line.
 * @returns {import('react').JSX.Element} The button with its choice.
 */
function ColorMenu({ name, colors, value, onChange, isOutline }) {
  const { t } = useTranslation();
  const nameOf = (/** @type {string | null} */ color) =>
    color === null ? t('edit.noFill') : t(`review.colors.${color}`);
  return (
    <DialogTrigger>
      <Tooltip text={name} detail={nameOf(value)}>
        <Button
          aria-label={`${name}: ${nameOf(value)}`}
          className="focus-ring grid size-8 shrink-0 place-content-center rounded-control data-hovered:bg-surface-hover"
        >
          {isOutline ? (
            <span
              className="size-4.5 rounded-full border-4 forced-color-adjust-none"
              style={{ borderColor: value ?? undefined }}
            />
          ) : (
            <Swatch color={value} className="border-line-control" />
          )}
        </Button>
      </Tooltip>
      <Popover offset={4} className={POPOVER}>
        <Dialog aria-label={name} className="outline-none">
          {({ close }) => (
            <Swatches
              name={name}
              colors={colors.map((color) => ({ color, label: nameOf(color) }))}
              value={value}
              onChange={(next) => {
                onChange(next);
                close();
              }}
            />
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}

/**
 * A thin line between groups.
 *
 * @returns {import('react').JSX.Element} The line.
 */
function Line() {
  return <Separator orientation="vertical" className="h-5 w-px bg-line-divider" />;
}

/**
 * The list of fonts.
 *
 * @param {object} props
 * @param {(typeof FONTS)[number]} props.value The chosen one.
 * @param {(font: (typeof FONTS)[number]) => void} props.onChange Called with the new choice.
 * @returns {import('react').JSX.Element} The list.
 */
function FontSelect({ value, onChange }) {
  const { t } = useTranslation();
  const options = FONTS.map((font) => ({ value: font, label: t(`edit.fonts.${font}`) }));
  return (
    <Select
      name={t('edit.font')}
      options={options}
      value={value}
      onChange={onChange}
      className="w-28 compact:w-32"
    />
  );
}

/**
 * The list of sizes of letters.
 *
 * @param {object} props
 * @param {number} props.value The chosen one.
 * @param {(size: number) => void} props.onChange Called with the new choice.
 * @returns {import('react').JSX.Element} The list.
 */
function SizeSelect({ value, onChange }) {
  const { t } = useTranslation();
  return (
    <Select
      name={t('edit.size')}
      options={SIZES.map((size) => ({ value: String(size), label: String(size) }))}
      value={String(value)}
      onChange={(size) => onChange(Number(size))}
      className="w-18"
    />
  );
}
