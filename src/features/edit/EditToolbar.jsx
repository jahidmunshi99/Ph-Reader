/**
 * @file The toolbar of the Edit workspace (S08): new text, images, shapes and overlays, and how words
 * look.
 */
import { Bold, ImagePlus, Italic, MousePointer2, Shapes, TriangleAlert, Type } from 'lucide-react';
import { Button, Dialog, DialogTrigger, Popover, Separator, Toolbar } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { IconToggle, Swatches } from '../../components/common/Choice.jsx';
import { Select } from '../../components/common/Field.jsx';
import { ToolButton, ToolMenu } from '../../components/common/ToolButton.jsx';
import { Tooltip } from '../../components/common/Tooltip.jsx';
import { PEN_COLORS, takeTool, useReviewStore } from '../../stores/review-store.js';
import { SHAPES } from '../review/ReviewToolbar.jsx';
import { changeLook, startObjectTool, useChosenObject } from './edit-actions.js';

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
  const style = useReviewStore((state) => state.objectStyle);
  const { object } = useChosenObject(id);
  const words = object?.kind === 'textBox' ? object : style;
  const hasColor = object && object.kind !== 'image' && object.kind !== 'cover';
  const color = hasColor ? object.color : style.color;
  const shape = SHAPES.find((item) => item.id === tool);
  const { reason } = view('editText');
  return (
    <Toolbar aria-label={t('edit.toolbar')} className="flex items-center gap-1 compact:gap-2">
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
      <Separator orientation="vertical" className="h-5 w-px bg-line-divider" />
      <FontSelect value={words.font} onChange={(font) => changeLook(id, object, { font })} />
      <SizeSelect
        value={words.fontSize}
        onChange={(size) => changeLook(id, object, { fontSize: size })}
      />
      <IconToggle
        name={t('edit.bold')}
        icon={Bold}
        isOn={words.isBold}
        onChange={(isBold) => changeLook(id, object, { isBold })}
      />
      <IconToggle
        name={t('edit.italic')}
        icon={Italic}
        isOn={words.isItalic}
        onChange={(isItalic) => changeLook(id, object, { isItalic })}
      />
      <DialogTrigger>
        <Tooltip text={t('review.color')} detail={t(`review.colors.${color}`)}>
          <Button
            aria-label={`${t('review.color')}: ${t(`review.colors.${color}`)}`}
            className="focus-ring grid size-8 shrink-0 place-content-center rounded-control data-hovered:bg-surface-hover"
          >
            <span
              className="size-4.5 rounded-full border border-line-control forced-color-adjust-none"
              style={{ backgroundColor: color }}
            />
          </Button>
        </Tooltip>
        <Popover
          offset={4}
          className="rounded-notification border border-line-divider bg-surface-raised p-2 shadow-popover"
        >
          <Dialog aria-label={t('review.color')} className="outline-none">
            {({ close }) => (
              <Swatches
                name={t('review.color')}
                colors={PEN_COLORS.map((item) => ({
                  color: item,
                  label: t(`review.colors.${item}`),
                }))}
                value={color}
                onChange={(next) => {
                  changeLook(id, object, { color: next });
                  close();
                }}
              />
            )}
          </Dialog>
        </Popover>
      </DialogTrigger>
      <Separator orientation="vertical" className="h-5 w-px bg-line-divider" />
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
    </Toolbar>
  );
}

/**
 * The list of fonts.
 *
 * @param {object} props
 * @param {(typeof FONTS)[number]} props.value The chosen one.
 * @param {(font: (typeof FONTS)[number]) => void} props.onChange Called with the new choice.
 * @param {string} [props.className] Classes for its width.
 * @returns {import('react').JSX.Element} The list.
 */
export function FontSelect({ value, onChange, className = 'w-28 compact:w-32' }) {
  const { t } = useTranslation();
  const options = FONTS.map((font) => ({ value: font, label: t(`edit.fonts.${font}`) }));
  return (
    <Select
      name={t('edit.font')}
      options={options}
      value={value}
      onChange={onChange}
      className={className}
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
export function SizeSelect({ value, onChange }) {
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
