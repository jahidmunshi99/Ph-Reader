/**
 * @file The toolbar of the Edit workspace (S08): choosing what is there, new text, images, shapes and overlays, then the look,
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
import { Dialog, DialogTrigger, Popover, Separator, Toolbar } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { IconButton } from '../../components/common/Button.jsx';
import { IconToggle } from '../../components/common/Choice.jsx';
import { NumberField, Select } from '../../components/common/Field.jsx';
import { ToolButton, ToolMenu } from '../../components/common/ToolButton.jsx';
import { ColorMenu, FontSelect, SizeSelect } from '../../components/common/TextLook.jsx';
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
import { takeFileFont } from './words-actions.js';

/** @typedef {import('../../services/native/marks.js').Mark} Mark */

const POPOVER =
  'rounded-notification border border-line-divider bg-surface-raised p-2 shadow-popover';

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
        detail={t('edit.selectDetail')}
        icon={MousePointer2}
        isOn={tool === null}
        onChange={() => takeTool(null)}
      />
      <ToolButton
        name={view('editText').name}
        words={view('editText').name}
        isRoomy
        detail={t('edit.addTextDetail')}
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
        <FontSelect
          value={object?.own ? 'own' : words.font}
          onChange={(font) => change({ font })}
          onOwn={object?.replaces?.hasFont ? () => void takeFileFont(id, object) : undefined}
        />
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
          // The height of a text box follows from its words, and the width too when they replace others.
          onChange={
            object.kind === 'textBox' &&
            (name === 'height' || (name === 'width' && object.replaces))
              ? undefined
              : (value) => changeMark(id, placeAt(object, { [name]: value }))
          }
        />
      ))}
    </div>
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
