/**
 * @file The six places at the edge of a page for a header, a footer or the page number.
 */
import { Plus } from 'lucide-react';
import { Button, Dialog, DialogTrigger, Popover, ToggleButton } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { Button as WordButton } from '../../components/common/Button.jsx';
import { TextField } from '../../components/common/Field.jsx';
import { fill, foreignIn, numberOf, TOKENS, upright } from '../../services/stamps/layout.js';
import { changeDraft } from '../../stores/organize-store.js';
import { classNames } from '../../utils/class-names.js';

/** Names of the places, in the order of `slots`. */
const PLACES = /** @type {const} */ ([
  'topLeft',
  'top',
  'topRight',
  'bottomLeft',
  'bottom',
  'bottomRight',
]);

/** Free space between two places, in points. */
const GAP = 8;

/**
 * Draws the places.
 *
 * @param {object} props
 * @param {import('../../services/stamps/settings.js').Header
 *   | import('../../services/stamps/settings.js').Numbers} props.stamp What is being made.
 * @param {import('../../services/pdf/mark-layers.js').MarkLayer} props.layer The page on the screen.
 * @param {number} props.pageCount All pages.
 * @returns {import('react').JSX.Element} The places.
 */
export function StampPlaces({ stamp, layer, pageCount }) {
  const { t } = useTranslation();
  const page = upright(layer);
  const { marginX, marginY, size } = stamp;
  // Around the line, and large enough to hit.
  const height = Math.max(size * 1.5, 16);
  const away = Math.max(0, marginY - (height - size * 0.72) / 2);
  const side = Math.min(marginX, page.width / 4);
  const width = (page.width - 2 * side - 2 * GAP) / 3;
  const isLying = layer.viewTurns % 2 === 1;
  return (
    <div
      className="absolute"
      role="group"
      aria-label={t(`organize.${stamp.kind}.places`)}
      style={{
        width: isLying ? `${(page.width / page.height) * 100}%` : '100%',
        height: isLying ? `${(page.height / page.width) * 100}%` : '100%',
        left: '50%',
        top: '50%',
        transform: `translate(-50%, -50%) rotate(${layer.viewTurns * 90}deg)`,
      }}
    >
      {PLACES.map((name, place) => {
        const style = {
          left: `${((side + (place % 3) * (width + GAP)) / page.width) * 100}%`,
          width: `${(width / page.width) * 100}%`,
          height: `${(height / page.height) * 100}%`,
          [place < 3 ? 'top' : 'bottom']: `${(away / page.height) * 100}%`,
        };
        return stamp.kind === 'numbers' ? (
          <ToggleButton
            key={name}
            aria-label={t(`organize.place.${name}`)}
            isSelected={stamp.place === place}
            onChange={() => changeDraft({ place })}
            style={style}
            className={placeClass(stamp.place === place)}
          >
            {stamp.place === place ? (
              <span className="sr-only">{numberOf(stamp, layer.position, pageCount)}</span>
            ) : (
              <Sign />
            )}
          </ToggleButton>
        ) : (
          <Slot
            key={name}
            name={t(`organize.place.${name}`)}
            stamp={stamp}
            place={place}
            style={style}
            words={fill(stamp.slots[place] ?? '', stamp, layer.position, pageCount)}
          />
        );
      })}
    </div>
  );
}

const placeClass = (/** @type {boolean} */ isUsed) => classNames('stamp-place', isUsed && 'used');

/**
 * Shows that something can be put here.
 *
 * @returns {import('react').JSX.Element} The sign.
 */
function Sign() {
  return <Plus size={14} aria-hidden="true" />;
}

/**
 * One place of a header or footer. It opens a field for its words.
 *
 * @param {object} props
 * @param {string} props.name Its name.
 * @param {import('../../services/stamps/settings.js').Header} props.stamp The header and footer.
 * @param {number} props.place Which place.
 * @param {import('react').CSSProperties} props.style Where it is.
 * @param {string} props.words The words on this page.
 * @returns {import('react').JSX.Element} The place.
 */
function Slot({ name, stamp, place, style, words }) {
  const { t } = useTranslation();
  const value = stamp.slots[place] ?? '';
  const change = (/** @type {string} */ next) =>
    changeDraft({ slots: stamp.slots.map((slot, index) => (index === place ? next : slot)) });
  const sign = foreignIn({ ...stamp, slots: [value, '', '', '', '', ''] });
  return (
    <DialogTrigger>
      <Button
        aria-label={words ? t('organize.header.used', { name, words }) : name}
        style={style}
        className={placeClass(words !== '')}
      >
        {!words && <Sign />}
      </Button>
      {/* Leaves the rest of the window alone, so that one press on "Add" is enough. */}
      <Popover
        isNonModal
        offset={8}
        className="rounded-notification border border-line-divider bg-surface-raised p-3 shadow-popover"
      >
        <Dialog aria-label={name} className="w-80 outline-none">
          <TextField
            label={name}
            value={value}
            onChange={change}
            hasFocus
            error={sign ? t('review.foreignSign', { sign }) : undefined}
          />
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {TOKENS.map((token) => (
              <WordButton
                key={token}
                size="toolbar"
                icon={Plus}
                onPress={() =>
                  change(`${value}${value && !value.endsWith(' ') ? ' ' : ''}{${token}}`)
                }
              >
                {t(`organize.header.token.${token}`)}
              </WordButton>
            ))}
          </div>
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
