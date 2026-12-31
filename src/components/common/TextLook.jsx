/**
 * @file Controls for how words look: font, size and colour.
 */
import { Button, Dialog, DialogTrigger, Popover } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { Swatch, Swatches } from './Choice.jsx';
import { Select } from './Field.jsx';
import { Tooltip } from './Tooltip.jsx';

const FONTS = /** @type {const} */ (['sans', 'serif', 'mono']);
/** @typedef {(typeof FONTS)[number]} Font */
const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 24, 32, 48, 72];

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
export function ColorMenu({ name, colors, value, onChange, isOutline }) {
  const { t } = useTranslation();
  const nameOf = (/** @type {string | null} */ color) =>
    color === null ? t('edit.noFill') : t(`review.colors.${color}`, { defaultValue: color });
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
      <Popover
        offset={4}
        className="rounded-notification border border-line-divider bg-surface-raised p-2 shadow-popover"
      >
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
 * The list of fonts.
 *
 * @param {object} props
 * @param {Font | 'own'} props.value The chosen one.
 * @param {(font: Font) => void} props.onChange Called with the new choice.
 * @param {() => void} [props.onOwn] Called when the font of the file is chosen. Without this it is not
 *   in the list.
 * @returns {import('react').JSX.Element} The list.
 */
export function FontSelect({ value, onChange, onOwn }) {
  const { t } = useTranslation();
  const fonts = /** @type {(Font | 'own')[]} */ (onOwn ? ['own', ...FONTS] : [...FONTS]);
  const options = fonts.map((font) => ({ value: font, label: t(`edit.fonts.${font}`) }));
  return (
    <Select
      name={t('edit.font')}
      options={options}
      value={value}
      onChange={(font) => (font === 'own' ? onOwn?.() : onChange(font))}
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
export function SizeSelect({ value, onChange }) {
  const { t } = useTranslation();
  // Words of a file can have any size.
  const sizes = SIZES.includes(value) ? SIZES : [...SIZES, value].sort((a, b) => a - b);
  return (
    <Select
      name={t('edit.size')}
      options={sizes.map((size) => ({
        value: String(size),
        label: String(Math.round(size * 10) / 10),
      }))}
      value={String(value)}
      onChange={(size) => onChange(Number(size))}
      className="w-18"
    />
  );
}
