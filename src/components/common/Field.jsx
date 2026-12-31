/**
 * @file Fields: text, password, search, number, list and slider. The label is above the field and always visible.
 */
import {
  ChevronDown,
  Check,
  CircleAlert,
  Eye,
  EyeOff,
  Minus,
  Plus,
  Search,
  TriangleAlert,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  Button as AriaButton,
  FieldError,
  Input,
  Label,
  ListBox,
  ListBoxItem,
  NumberField as AriaNumberField,
  Popover,
  SearchField as AriaSearchField,
  Select as AriaSelect,
  SelectValue,
  Slider as AriaSlider,
  SliderOutput,
  SliderThumb,
  SliderTrack,
  Text,
  TextField as AriaTextField,
} from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { classNames } from '../../utils/class-names.js';

const BOX =
  'min-h-8 w-full rounded-control border border-line-control bg-surface-raised text-body text-primary ' +
  'outline-2 -outline-offset-1 outline-transparent';

/**
 * For fields where the exact letters count, such as a search. The system must not suggest or correct
 * anything; on macOS that would lie over the results.
 */
export const EXACT_LETTERS = /** @type {const} */ ({
  autoComplete: 'off',
  autoCorrect: 'off',
  autoCapitalize: 'off',
  spellCheck: false,
  writingsuggestions: 'false',
});

/**
 * A line of text to fill in.
 *
 * @param {object} props
 * @param {string} props.label Name above the field.
 * @param {boolean} [props.isLabelHidden] Only speak the name, when a heading already shows it.
 * @param {string} props.value What is typed.
 * @param {string} [props.placeholder] What counts while nothing is typed.
 * @param {(value: string) => void} props.onChange Called on every change.
 * @param {() => void} [props.onLeave] Called when the person leaves the field; check it here.
 * @param {string} [props.help] Line below the field.
 * @param {string} [props.error] What is wrong and what fits. Replaces the help.
 * @param {boolean} [props.hasFocus] Whether it takes the focus when it appears.
 * @returns {import('react').JSX.Element} The field.
 */
export function TextField({
  label,
  isLabelHidden,
  value,
  placeholder,
  onChange,
  onLeave,
  help,
  error,
  hasFocus,
}) {
  return (
    <AriaTextField
      value={value}
      autoFocus={hasFocus}
      onChange={onChange}
      onBlur={onLeave}
      isInvalid={Boolean(error)}
      className="flex flex-col gap-1"
    >
      <Label className={isLabelHidden ? 'sr-only' : 'text-small text-secondary'}>{label}</Label>
      <Input
        {...EXACT_LETTERS}
        placeholder={placeholder}
        className={classNames(
          BOX,
          'px-2.5 placeholder:text-secondary data-focused:border-accent-base data-focused:outline-accent-base data-invalid:border-danger-base',
        )}
      />
      {help && !error && (
        <Text slot="description" className="text-small text-secondary">
          {help}
        </Text>
      )}
      <FieldError className="flex items-center gap-1.5 text-small font-semibold text-danger-base">
        <CircleAlert size={14} aria-hidden="true" />
        {error}
      </FieldError>
    </AriaTextField>
  );
}

/**
 * A field for a password. It can be shown, pasted into, and says when Caps Lock is on.
 *
 * @param {object} props
 * @param {string} props.label Name above the field.
 * @param {string} props.value What is typed.
 * @param {(value: string) => void} props.onChange Called on every change.
 * @param {() => void} [props.onEnter] Called when Enter is pressed.
 * @param {string} [props.error] What is wrong. Replaces the help.
 * @param {string} [props.help] Line below the field.
 * @param {boolean} [props.hasFocus] Whether it takes the focus when it appears.
 * @param {import('react').ReactNode} [props.children] What is said about the password, below the field.
 * @returns {import('react').JSX.Element} The field.
 */
export function PasswordField({
  label,
  value,
  onChange,
  onEnter,
  error,
  help,
  hasFocus = true,
  children,
}) {
  const { t } = useTranslation();
  const [isShown, setIsShown] = useState(false);
  const [hasCapsLock, setHasCapsLock] = useState(false);
  const readCapsLock = (/** @type {import('react').KeyboardEvent} */ event) =>
    setHasCapsLock(event.getModifierState('CapsLock'));
  return (
    <AriaTextField
      value={value}
      onChange={onChange}
      isInvalid={Boolean(error)}
      type={isShown ? 'text' : 'password'}
      autoComplete="off"
      autoFocus={hasFocus}
      className="flex flex-col gap-1"
    >
      <Label className="text-small text-secondary">{label}</Label>
      <span className="relative">
        <Input
          spellCheck={false}
          onKeyUp={readCapsLock}
          onKeyDown={(event) => {
            readCapsLock(event);
            if (event.key === 'Enter') onEnter?.();
          }}
          className={classNames(
            BOX,
            'pr-9 pl-2.5 data-focused:border-accent-base data-focused:outline-accent-base data-invalid:border-danger-base',
          )}
        />
        <AriaButton
          aria-label={isShown ? t('control.hidePassword') : t('control.showPassword')}
          onPress={() => setIsShown(!isShown)}
          className="focus-ring absolute inset-y-1 right-1 grid w-6 place-content-center rounded-control text-secondary outline-offset-0 data-hovered:bg-surface-hover"
        >
          {isShown ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
        </AriaButton>
      </span>
      {children}
      {help && !error && (
        <Text slot="description" className="text-small text-secondary">
          {help}
        </Text>
      )}
      <FieldError className="flex items-center gap-1.5 text-small font-semibold text-danger-base">
        <CircleAlert size={14} aria-hidden="true" />
        {error}
      </FieldError>
      <span role="status">
        {hasCapsLock && (
          <span className="flex items-center gap-1.5 text-small font-semibold text-warning-base">
            <TriangleAlert size={14} aria-hidden="true" />
            {t('control.capsLock')}
          </span>
        )}
      </span>
    </AriaTextField>
  );
}

/**
 * A field that searches while the person types. Esc clears it.
 *
 * @param {object} props
 * @param {string} props.label Spoken name.
 * @param {string} props.placeholder What can be searched.
 * @param {string} props.value What is typed.
 * @param {(value: string) => void} props.onChange Called on every change.
 * @param {import('react').Ref<HTMLInputElement>} [props.inputRef] To move the focus here.
 * @param {import('react').ReactNode} [props.children] Shown at the end while the field is empty.
 * @returns {import('react').JSX.Element} The field.
 */
export function SearchField({ label, placeholder, value, onChange, inputRef, children }) {
  const { t } = useTranslation();
  return (
    <AriaSearchField
      aria-label={label}
      value={value}
      onChange={onChange}
      className={classNames(
        BOX,
        'flex items-center gap-2 px-2.5 has-data-focused:border-accent-base has-data-focused:outline-accent-base',
      )}
    >
      <Search size={16} aria-hidden="true" className="shrink-0 text-secondary" />
      <Input
        {...EXACT_LETTERS}
        ref={inputRef}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-tertiary [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <AriaButton
          aria-label={t('control.clear')}
          className="grid size-6 place-content-center rounded-control text-secondary data-hovered:bg-surface-hover"
        >
          <X size={14} aria-hidden="true" />
        </AriaButton>
      ) : (
        children
      )}
    </AriaSearchField>
  );
}

/**
 * A number with a unit. Arrow keys change it by one; it is used after Enter or when the person leaves.
 *
 * @param {object} props
 * @param {string} props.label Name above the field.
 * @param {string} [props.unit] What it is counted in.
 * @param {number} props.value The number.
 * @param {(value: number) => void} [props.onChange] Called with a new number; without it the field
 *   can only be read.
 * @param {number} [props.least] The smallest number.
 * @param {number} [props.most] The largest number.
 * @param {boolean} [props.isInline] Puts the name beside the field, for toolbars.
 * @returns {import('react').JSX.Element} The field.
 */
export function NumberField({ label, unit, value, onChange, least, most, isInline }) {
  return (
    <AriaNumberField
      value={Math.round(value * 10) / 10}
      minValue={least}
      maxValue={most}
      isReadOnly={!onChange}
      formatOptions={{ maximumFractionDigits: 1 }}
      onChange={(next) => {
        if (!Number.isNaN(next)) onChange?.(next);
      }}
      className={classNames(
        'flex',
        isInline ? 'shrink-0 items-center gap-1.5' : 'min-w-0 flex-1 flex-col gap-1',
      )}
    >
      <Label className={classNames('text-secondary', !isInline && 'text-small')}>{label}</Label>
      <span className={classNames('relative', isInline && 'w-20')}>
        <Input
          className={classNames(
            BOX,
            'pr-8 pl-2.5 data-focused:border-accent-base data-focused:outline-accent-base',
            !onChange && 'border-line-divider bg-transparent',
          )}
        />
        <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-secondary">
          {unit}
        </span>
      </span>
    </AriaNumberField>
  );
}

/**
 * A small whole number with a button on each side.
 *
 * @param {object} props
 * @param {string} props.label Name above the field.
 * @param {boolean} [props.isLabelHidden] Only speak the name, when a heading already shows it.
 * @param {string} props.lessName Spoken name of the button for one less.
 * @param {string} props.moreName Spoken name of the button for one more.
 * @param {number} props.value The number.
 * @param {(value: number) => void} props.onChange Called with a new number.
 * @param {number} props.least The smallest number.
 * @param {number} props.most The largest number.
 * @returns {import('react').JSX.Element} The field.
 */
export function Stepper({
  label,
  isLabelHidden,
  lessName,
  moreName,
  value,
  onChange,
  least,
  most,
}) {
  const button =
    'grid w-8 shrink-0 place-content-center outline-none data-disabled:text-tertiary data-hovered:bg-surface-hover';
  return (
    <AriaNumberField
      value={value}
      minValue={least}
      maxValue={most}
      formatOptions={{ maximumFractionDigits: 0 }}
      onChange={(next) => {
        if (!Number.isNaN(next)) onChange(next);
      }}
      className="flex flex-col gap-1.5"
    >
      <Label className={isLabelHidden ? 'sr-only' : 'text-small font-semibold text-secondary'}>
        {label}
      </Label>
      <span
        className={classNames(
          BOX,
          'flex overflow-hidden has-data-focused:border-accent-base has-data-focused:outline-accent-base',
        )}
      >
        <AriaButton slot="decrement" aria-label={lessName} className={button}>
          <Minus size={14} aria-hidden="true" />
        </AriaButton>
        <Input className="w-9 min-w-0 flex-1 border-x border-line-control bg-transparent text-center tabular-nums outline-none" />
        <AriaButton slot="increment" aria-label={moreName} className={button}>
          <Plus size={14} aria-hidden="true" />
        </AriaButton>
      </span>
    </AriaNumberField>
  );
}

/**
 * A list that opens below. Type to find, arrows and Enter to choose.
 *
 * @template {string} Value
 * @param {object} props
 * @param {string} props.name Spoken name; the visible name is in the row it stands in.
 * @param {string} [props.descriptionId] Element that explains it.
 * @param {import('./Choice.jsx').Option<Value>[]} props.options The choices.
 * @param {Value} props.value The chosen one.
 * @param {(value: Value) => void} props.onChange Called with the new choice.
 * @param {string} [props.className] Classes for its width.
 * @param {import('lucide-react').LucideIcon} [props.icon] Sign before what is chosen.
 * @param {(value: Value) => import('react').ReactNode} [props.renderState] What is said about a choice
 *   at the end of its line.
 * @returns {import('react').JSX.Element} The list.
 */
export function Select({
  name,
  descriptionId,
  options,
  value,
  onChange,
  className = 'min-w-52',
  icon: Icon,
  renderState,
}) {
  return (
    <AriaSelect
      aria-label={name}
      aria-describedby={descriptionId}
      value={value}
      onChange={(next) => {
        const option = options.find((item) => item.value === next);
        if (option) onChange(option.value);
      }}
    >
      <AriaButton
        className={classNames(
          BOX,
          'flex items-center gap-1.5 px-2.5 text-left data-focus-visible:outline-accent-base',
          className,
        )}
      >
        {Icon && <Icon size={16} aria-hidden="true" className="shrink-0" />}
        <SelectValue className="flex min-w-0 flex-1 gap-1.5">
          {({ selectedText }) => (
            <>
              <span className="flex-1 truncate">{selectedText}</span>
              {renderState?.(value)}
            </>
          )}
        </SelectValue>
        <ChevronDown size={16} aria-hidden="true" />
      </AriaButton>
      <Popover
        offset={4}
        className="min-w-(--trigger-width) overflow-y-auto rounded-notification border border-line-divider bg-surface-raised p-1 shadow-popover"
      >
        <ListBox className="outline-none">
          {options.map((option) => (
            <ListBoxItem
              key={option.value}
              id={option.value}
              textValue={option.label}
              className="flex row-7.5 items-center gap-2 rounded-control px-2 text-primary outline-none data-focused:bg-accent-soft"
            >
              <span className="grid size-4 place-content-center">
                {option.value === value && <Check size={14} aria-hidden="true" />}
              </span>
              {option.label}
              {renderState && <span className="ml-auto pl-4">{renderState(option.value)}</span>}
            </ListBoxItem>
          ))}
        </ListBox>
      </Popover>
    </AriaSelect>
  );
}

/**
 * A part of the whole, chosen by moving a handle.
 *
 * @param {object} props
 * @param {string} props.label Name beside it.
 * @param {number} props.value From 0 to 1.
 * @param {number} props.least The smallest value.
 * @param {(value: number) => void} props.onChange Called with the new value.
 * @returns {import('react').JSX.Element} The slider.
 */
export function Slider({ label, value, least, onChange }) {
  return (
    <AriaSlider
      value={value}
      minValue={least}
      maxValue={1}
      step={0.01}
      formatOptions={{ style: 'percent' }}
      onChange={(next) => onChange(Number(next))}
      className="flex shrink-0 items-center gap-2"
    >
      <Label className="text-secondary">{label}</Label>
      <SliderTrack className="relative h-6 w-20">
        <span className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-line-control" />
        <span
          className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-accent-base"
          style={{ width: `${((value - least) / (1 - least)) * 100}%` }}
        />
        <SliderThumb className="top-1/2 size-3.5 rounded-full bg-accent-base outline-2 outline-offset-2 outline-transparent data-focus-visible:outline-accent-base" />
      </SliderTrack>
      <SliderOutput className="w-10 tabular-nums" />
    </AriaSlider>
  );
}
