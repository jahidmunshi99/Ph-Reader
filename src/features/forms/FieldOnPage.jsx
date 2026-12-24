/**
 * @file One place of a field on a page, which can be typed into, chosen from or switched.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  canChoose,
  FIELD_PADDING,
  fontSizeOf,
  isSame,
  labelsOf,
  statusOf,
  valueOf,
} from '../../services/forms/fields.js';
import { foreignSign, letterStyle, LINE_HEIGHT } from '../../services/marks/text.js';
import { fillField } from '../../stores/edits-store.js';
import { useFormStore } from '../../stores/form-store.js';
import { classNames } from '../../utils/class-names.js';
import { placeStyle } from '../review/on-page.js';
import { goToNeighbour, useFieldValues } from './form-actions.js';
import { useFieldName } from './use-field-name.js';

/**
 * @typedef {import('../../services/pdf/forms.js').Field} Field
 * @typedef {import('../../services/pdf/forms.js').Widget} Widget
 * @typedef {HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement} Entry
 */

/**
 * Gives a length on the page as it is on the screen.
 *
 * @param {number} size In points.
 * @returns {string} The length for a style.
 */
const scaled = (size) => `calc(${size}px * var(--total-scale-factor))`;

/**
 * Draws the place.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {import('./form-actions.js').PlacedField} props.placed The field.
 * @param {Widget} props.widget The place.
 * @param {import('../../services/pdf/mark-layers.js').MarkLayer} props.layer Its page.
 * @returns {import('react').JSX.Element} The place.
 */
export function FieldOnPage({ id, placed, widget, layer }) {
  const { t } = useTranslation();
  const { field } = placed;
  const { type } = field;
  const name = useFieldName()(placed);
  const values = useFieldValues(id);
  const isHighlighted = useFormStore((state) => state.isHighlighted);
  const isChecked = useFormStore((state) => state.checkedId === id);
  const value = valueOf(field, values);
  const isMissing = isChecked && statusOf(field, values) === 'missing';
  // What the file draws stays to be seen until something else is in the field.
  const isAsDrawn =
    type !== 'list' && widget.isDrawn && value.length > 0 && isSame(value, field.value);

  // The person can turn the view, and not every author turns the fields with their page.
  const turns = (layer.turns + layer.viewTurns - widget.turns + 8) % 4;
  const isMain =
    type === 'radio' && value.length > 0
      ? widget.value === value[0]
      : widget.id === placed.widget.id;
  return (
    <div
      className={classNames(
        'form-field',
        isHighlighted && 'highlighted',
        isAsDrawn && 'as-drawn',
        isMissing && 'missing',
      )}
      style={placeStyle(layer, widget.rect)}
    >
      {type === 'signature' ? (
        <span className="signature" style={{ fontSize: scaled(9) }}>
          {t('forms.signature')}
        </span>
      ) : (
        <Control
          id={id}
          field={field}
          widget={widget}
          value={value}
          name={name}
          turns={turns}
          isMain={isMain}
          isMissing={isMissing}
        />
      )}
      {isMissing && isMain && (
        <span aria-hidden="true" className="note">
          {t('forms.required')}
        </span>
      )}
    </div>
  );
}

/**
 * The control in a place.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {Field} props.field The field.
 * @param {Widget} props.widget The place.
 * @param {readonly string[]} props.value What the field holds.
 * @param {string} props.name What it is called.
 * @param {number} props.turns Quarter turns to the right of what is in it.
 * @param {boolean} props.isMain Whether going to the field leads to this place.
 * @param {boolean} props.isMissing Whether it is empty although it must not be.
 * @returns {import('react').JSX.Element} The control with its help.
 */
function Control({ id, field, widget, value, name, turns, isMain, isMissing }) {
  const { t } = useTranslation();
  const { key, type, options } = field;
  const helpId = useId();
  const entry = useRef(/** @type {Entry | null} */ (null));
  // A sign that the fonts for fields do not have; it was not taken.
  const [sign, setSign] = useState(/** @type {string | null} */ (null));
  // While signs are being put together, as with the keyboards of many languages.
  const [draft, setDraft] = useState(/** @type {string | null} */ (null));
  const [isHelpHidden, setHelpHidden] = useState(false);

  const isWanted = useFormStore((state) => state.wanted === key) && isMain;
  useEffect(() => {
    if (!isWanted) return;
    useFormStore.setState({ wanted: null });
    entry.current?.focus({ preventScroll: true });
  }, [isWanted]);

  const fill = (/** @type {readonly string[]} */ next) => {
    if (!isSame(next, value)) fillField(id, key, next);
  };
  const take = (/** @type {string} */ typed) => {
    const words = [...typed].filter((letter) => foreignSign(letter) === null).join('');
    setSign(foreignSign(typed));
    const known = options.find(({ label }) => label === words);
    fill(words === '' ? [] : [known?.value ?? words]);
  };
  const [text = ''] = labelsOf(field, value);

  /** @type {import('react').CSSProperties} */
  const letters = {
    ...letterStyle(field),
    fontSize: scaled(fontSizeOf(field, widget, text)),
    lineHeight: LINE_HEIGHT,
    padding: `0 ${scaled(widget.edge + FIELD_PADDING)}`,
    textAlign: /** @type {const} */ (['left', 'center', 'right'])[field.align],
    color: field.color,
  };
  const shared = {
    'aria-label': name,
    'aria-required': field.isRequired || undefined,
    'aria-invalid': isMissing || sign !== null || undefined,
    'aria-describedby': helpId,
    onFocus: () => {
      setHelpHidden(false);
      useFormStore.setState({ current: key });
    },
    onBlur: () => {
      setSign(null);
      setDraft(null);
    },
    onKeyDown: (/** @type {import('react').KeyboardEvent} */ event) => {
      if (event.key === 'Escape') setHelpHidden(true);
      const isPlain = !event.ctrlKey && !event.metaKey && !event.altKey;
      if (event.key === 'Tab' && isPlain && goToNeighbour(id, key, event.shiftKey ? -1 : 1)) {
        event.preventDefault();
      }
    },
  };
  const typing = {
    ...shared,
    value: draft ?? text,
    maxLength: field.maxLength || undefined,
    spellCheck: false,
    autoComplete: 'off',
    onChange: (
      /** @type {import('react').ChangeEvent<HTMLInputElement | HTMLTextAreaElement>} */ event,
    ) => {
      const { isComposing } = /** @type {InputEvent} */ (event.nativeEvent);
      if (isComposing) setDraft(event.target.value);
      else take(event.target.value);
    },
    onCompositionEnd: (
      /** @type {import('react').CompositionEvent<HTMLInputElement | HTMLTextAreaElement>} */ event,
    ) => {
      setDraft(null);
      take(event.currentTarget.value);
    },
  };

  const turned = turns !== 0 && {
    inset: 'auto',
    left: '50%',
    top: '50%',
    width: turns % 2 ? '100cqh' : '100%',
    height: turns % 2 ? '100cqw' : '100%',
    transform: `translate(-50%, -50%) rotate(${turns * 90}deg)`,
  };
  const listId = `${helpId}-options`;
  const setEntry = (/** @type {Entry | null} */ element) => {
    entry.current = element;
  };
  const help = [
    field.format && t('forms.dateForm', { format: field.format }),
    field.maxLength > 0 && t('forms.most', { count: field.maxLength }),
    t('forms.nextKey'),
  ].filter(Boolean);
  return (
    <>
      <div className="inner" style={turned || undefined}>
        {type === 'text' && field.isMultiline && (
          <textarea
            ref={setEntry}
            {...typing}
            style={{ ...letters, padding: scaled(widget.edge + FIELD_PADDING) }}
          />
        )}
        {(type === 'text' && !field.isMultiline) || (type === 'combo' && field.isEditable) ? (
          <>
            <input
              ref={setEntry}
              type={field.isPassword ? 'password' : 'text'}
              list={options.length > 0 ? listId : undefined}
              {...typing}
              style={field.isComb ? { ...letters, ...combStyle(field, widget) } : letters}
            />
            {options.length > 0 && (
              <datalist id={listId}>
                {options.map((option) => (
                  <option key={option.value} value={option.label} />
                ))}
              </datalist>
            )}
          </>
        ) : null}
        {((type === 'combo' && !field.isEditable) || type === 'list') && (
          <select
            ref={setEntry}
            {...shared}
            multiple={type === 'list'}
            value={type === 'list' ? [...value] : (value[0] ?? '')}
            onChange={(event) => {
              const chosen = [...event.target.selectedOptions].map((option) => option.value);
              fill((field.isMulti ? chosen : chosen.slice(-1)).filter((item) => item !== ''));
            }}
            style={letters}
          >
            {type === 'combo' && <option value="" />}
            {options.map((option) => (
              <option
                key={option.value}
                value={option.value}
                disabled={!canChoose(field, option)}
                title={canChoose(field, option) ? undefined : t('forms.foreignOption')}
              >
                {option.label}
              </option>
            ))}
          </select>
        )}
        {(type === 'check' || type === 'radio') && (
          <input
            ref={setEntry}
            type={type === 'check' ? 'checkbox' : 'radio'}
            name={`form-${id}-${key}`}
            {...shared}
            aria-label={field.widgets.length > 1 ? `${name}: ${widget.value}` : name}
            checked={value[0] === widget.value}
            onChange={(event) => fill(event.target.checked ? [widget.value] : [])}
          />
        )}
      </div>
      <p
        id={helpId}
        role={sign ? 'alert' : undefined}
        className={classNames('help', isHelpHidden && !sign && 'invisible')}
      >
        {sign ? (
          t('review.foreignSign', { sign })
        ) : (
          <>
            <strong>{field.isRequired ? t('forms.nameRequired', { name }) : name}</strong>
            <span>{help.join(' · ')}</span>
          </>
        )}
      </p>
    </>
  );
}

/**
 * Puts every letter in the middle of its cell, as near as a field of the web view can do it.
 *
 * @param {Field} field The field.
 * @param {Widget} widget The place.
 * @returns {import('react').CSSProperties} The style.
 */
function combStyle({ maxLength }, { rect: [left, bottom, right, top], turns, edge }) {
  const width = (turns % 2 ? top - bottom : right - left) - 2 * edge;
  const cell = width / maxLength;
  return {
    fontFamily: 'Courier, "Courier New", "Liberation Mono", monospace',
    letterSpacing: `calc(${cell}px * var(--total-scale-factor) - 1ch)`,
    padding: 0,
    paddingLeft: `calc(${edge + cell / 2}px * var(--total-scale-factor) - 0.5ch)`,
    textAlign: 'left',
  };
}
