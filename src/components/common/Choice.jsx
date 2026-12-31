/**
 * @file Controls for choosing: switch, checkbox, radio buttons and the segmented choice. What is
 * chosen always has a second sign besides its colour.
 */
import { Check } from 'lucide-react';
import {
  Button as AriaButton,
  Checkbox as AriaCheckbox,
  Radio,
  RadioGroup as AriaRadioGroup,
  Switch as AriaSwitch,
  ToggleButton,
  ToggleButtonGroup,
} from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { classNames } from '../../utils/class-names.js';
import { Tooltip } from './Tooltip.jsx';

/**
 * @template {string} Value
 * @typedef {{ value: Value, label: string, icon?: import('lucide-react').LucideIcon }} Option
 */

/**
 * A switch that takes effect at once. "On" or "Off" is written beside it.
 *
 * @param {object} props
 * @param {boolean} props.isOn Whether it is on.
 * @param {(isOn: boolean) => void} props.onChange Called with the new state.
 * @param {string} props.name Spoken name; the visible name is in the row it stands in.
 * @param {string} [props.descriptionId] Element that explains it.
 * @returns {import('react').JSX.Element} The switch.
 */
export function Switch({ isOn, onChange, name, descriptionId }) {
  const { t } = useTranslation();
  return (
    <AriaSwitch
      isSelected={isOn}
      onChange={onChange}
      aria-label={name}
      aria-describedby={descriptionId}
      className="group inline-flex items-center gap-2.5"
    >
      <span aria-hidden="true" className="text-small text-secondary">
        {isOn ? t('control.on') : t('control.off')}
      </span>
      <span
        className={classNames(
          'flex h-5.5 w-9.5 items-center rounded-full border p-0.5 outline-2 outline-offset-2 outline-transparent transition-colors duration-100 group-data-focus-visible:outline-accent-base',
          isOn
            ? 'justify-between border-accent-base bg-accent-base'
            : 'border-line-control bg-surface-raised',
        )}
      >
        {isOn && (
          <Check size={12} strokeWidth={3} aria-hidden="true" className="ml-0.5 text-on-accent" />
        )}
        <span
          className={classNames(
            'rounded-full',
            isOn ? 'size-4 bg-surface-raised' : 'size-3.5 bg-line-control',
          )}
        />
      </span>
    </AriaSwitch>
  );
}

/**
 * A checkbox with its label.
 *
 * @param {object} props
 * @param {boolean} props.isChecked Whether it is checked.
 * @param {(isChecked: boolean) => void} props.onChange Called with the new state.
 * @param {import('react').ReactNode} props.children The label, also part of the target.
 * @returns {import('react').JSX.Element} The checkbox.
 */
export function Checkbox({ isChecked, onChange, children }) {
  return (
    <AriaCheckbox
      isSelected={isChecked}
      onChange={onChange}
      className="group inline-flex min-h-6 items-center gap-2"
    >
      <span
        className={classNames(
          'grid size-4 shrink-0 place-content-center rounded-key border outline-2 outline-offset-2 outline-transparent group-data-focus-visible:outline-accent-base',
          isChecked
            ? 'border-accent-base bg-accent-base text-on-accent'
            : 'border-line-control bg-surface-raised',
        )}
      >
        {isChecked && <Check size={12} strokeWidth={3} aria-hidden="true" />}
      </span>
      {children}
    </AriaCheckbox>
  );
}

/**
 * Radio buttons with a name for the group. Arrow keys move between them.
 *
 * @template {string} Value
 * @param {object} props
 * @param {string} props.name Name of the group.
 * @param {boolean} [props.isNameHidden] Only speak the name, when a heading already shows it.
 * @param {Option<Value>[]} props.options The choices.
 * @param {Value | null} props.value The chosen one, or null when what is chosen is not one of them.
 * @param {(value: Value) => void} props.onChange Called with the new choice.
 * @param {(value: Value) => import('react').ReactNode} [props.renderPicture] Picture above a label.
 * @param {string} [props.className] Classes for the row or column of choices.
 * @returns {import('react').JSX.Element} The group.
 */
export function RadioGroup({
  name,
  isNameHidden,
  options,
  value,
  onChange,
  renderPicture,
  className = 'flex flex-col gap-0.5',
}) {
  return (
    <AriaRadioGroup
      aria-label={name}
      value={value}
      onChange={(next) => {
        const option = options.find((item) => item.value === next);
        if (option) onChange(option.value);
      }}
    >
      {!isNameHidden && (
        <span aria-hidden="true" className="mb-1.5 block font-semibold">
          {name}
        </span>
      )}
      <div className={className}>
        {options.map((option) => {
          const isChosen = option.value === value;
          return (
            <Radio key={option.value} value={option.value} className="group flex flex-col gap-2">
              {renderPicture && (
                <span
                  aria-hidden="true"
                  className={classNames(
                    'overflow-hidden rounded-control border-2',
                    isChosen ? 'border-accent-base' : 'border-line-divider',
                  )}
                >
                  {renderPicture(option.value)}
                </span>
              )}
              <span className="flex min-h-6 items-center gap-2">
                <span
                  className={classNames(
                    'grid size-4 shrink-0 place-content-center rounded-full border bg-surface-raised outline-2 outline-offset-2 outline-transparent group-data-focus-visible:outline-accent-base',
                    isChosen ? 'border-accent-base' : 'border-line-control',
                  )}
                >
                  {isChosen && <span className="size-2 rounded-full bg-accent-base" />}
                </span>
                {option.label}
              </span>
            </Radio>
          );
        })}
      </div>
    </AriaRadioGroup>
  );
}

/**
 * Up to four choices side by side. One is always chosen. An option with an icon shows only that; its
 * label is spoken and in the tooltip.
 *
 * @template {string} Value
 * @param {object} props
 * @param {string} props.name Spoken name of the group.
 * @param {string} [props.descriptionId] Element that explains it.
 * @param {Option<Value>[]} props.options Two to four choices.
 * @param {Value} props.value The chosen one.
 * @param {(value: Value) => void} props.onChange Called with the new choice.
 * @param {boolean} [props.isPlain] Without an edge around the group, for toolbars.
 * @param {boolean} [props.isWide] Fills the line, with choices of the same width.
 * @returns {import('react').JSX.Element} The group.
 */
export function SegmentedChoice({
  name,
  descriptionId,
  options,
  value,
  onChange,
  isPlain,
  isWide,
}) {
  return (
    <ToggleButtonGroup
      aria-label={name}
      aria-describedby={descriptionId}
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={[value]}
      onSelectionChange={(keys) => {
        const option = options.find((item) => keys.has(item.value));
        if (option) onChange(option.value);
      }}
      className={classNames(
        'shrink-0',
        isWide ? 'flex' : 'inline-flex',
        isPlain
          ? 'gap-1'
          : 'gap-0.5 rounded-control border border-line-control bg-surface-raised p-0.5',
      )}
    >
      {options.map(({ value: id, label, icon: Icon }) => {
        const button = (
          <ToggleButton
            key={id}
            id={id}
            aria-label={Icon ? label : undefined}
            className={classNames(
              'focus-ring min-h-6.5 rounded-key border border-transparent text-primary data-focus-visible:z-10 data-hovered:bg-surface-hover data-selected:border-accent-base data-selected:bg-accent-soft data-selected:font-semibold data-selected:text-accent-base',
              isPlain ? 'size-8 grid place-content-center' : Icon ? 'px-2.5' : 'px-3',
              isWide && 'flex-1',
            )}
          >
            {Icon ? <Icon size={16} aria-hidden="true" /> : label}
          </ToggleButton>
        );
        return Icon ? (
          <Tooltip key={id} text={label}>
            {button}
          </Tooltip>
        ) : (
          button
        );
      })}
    </ToggleButtonGroup>
  );
}

/**
 * An icon button that stays pressed while something is shown or on.
 *
 * @param {object} props
 * @param {string} props.name What it shows or switches on.
 * @param {string} [props.detail] A second line in the tooltip.
 * @param {import('lucide-react').LucideIcon} props.icon The icon.
 * @param {boolean} props.isOn Whether it is on.
 * @param {(isOn: boolean) => void} props.onChange Called with the new state.
 * @returns {import('react').JSX.Element} The button.
 */
export function IconToggle({ name, detail, icon: Icon, isOn, onChange }) {
  return (
    <Tooltip text={name} detail={detail}>
      <ToggleButton
        aria-label={name}
        isSelected={isOn}
        onChange={onChange}
        className="focus-ring grid size-8 shrink-0 place-content-center rounded-control border border-transparent data-hovered:bg-surface-hover data-selected:border-accent-base data-selected:bg-accent-soft data-selected:text-accent-base"
      >
        <Icon size={18} aria-hidden="true" />
      </ToggleButton>
    </Tooltip>
  );
}

/**
 * A small choice above a list that makes it narrower. Chosen ones have a check mark.
 *
 * @param {object} props
 * @param {string} props.label The words on it.
 * @param {string} [props.name] Spoken name and tooltip, when the words are too short to explain it.
 * @param {boolean} props.isOn Whether it is chosen.
 * @param {(isOn: boolean) => void} props.onChange Called with the new state.
 * @returns {import('react').JSX.Element} The chip.
 */
export function FilterChip({ label, name, isOn, onChange }) {
  const chip = (
    <ToggleButton
      aria-label={name}
      isSelected={isOn}
      onChange={onChange}
      className="focus-ring inline-flex min-h-6 items-center gap-1.5 rounded-full border border-line-control bg-surface-raised px-2.5 data-hovered:bg-surface-hover data-selected:border-accent-base data-selected:bg-accent-soft data-selected:text-accent-base"
    >
      {isOn && <Check size={14} aria-hidden="true" />}
      {label}
    </ToggleButton>
  );
  return name ? <Tooltip text={name}>{chip}</Tooltip> : chip;
}

/**
 * Colours to choose from. The chosen one has a ring around it.
 *
 * @template {string | null} Color
 * @param {object} props
 * @param {string} props.name What they are for.
 * @param {{ color: Color, label: string }[]} props.colors The colours; null means none.
 * @param {string | null} props.value The chosen one.
 * @param {(color: Color) => void} props.onChange Called with the new choice.
 * @returns {import('react').JSX.Element} The colours.
 */
export function Swatches({ name, colors, value, onChange }) {
  return (
    <div role="radiogroup" aria-label={name} className="flex gap-1">
      {colors.map(({ color, label }) => (
        <Tooltip key={color} text={label}>
          <AriaButton
            render={(props) => <button {...props} role="radio" aria-checked={value === color} />}
            aria-label={label}
            onPress={() => onChange(color)}
            className="focus-ring grid size-6 place-content-center rounded-full"
          >
            <Swatch
              color={color}
              className={
                value === color
                  ? 'border-surface-raised outline-2 outline-accent-base'
                  : 'border-line-control'
              }
            />
          </AriaButton>
        </Tooltip>
      ))}
    </div>
  );
}

/**
 * A round sample of a colour, or a struck out one for none.
 *
 * @param {object} props
 * @param {string | null} props.color The colour.
 * @param {string} props.className Classes for its edge.
 * @returns {import('react').JSX.Element} The sample.
 */
export function Swatch({ color, className }) {
  return (
    <span
      className={classNames(
        'size-4.5 rounded-full border forced-color-adjust-none',
        className,
        color === null &&
          'bg-[linear-gradient(to_top_right,transparent_46%,var(--danger-base)_46%_54%,transparent_54%)]',
      )}
      style={color === null ? undefined : { backgroundColor: color }}
    />
  );
}
