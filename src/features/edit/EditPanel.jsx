/**
 * @file The properties of the chosen object beside the pages (S08). In a narrow window it is a strip
 * of icons that opens over the pages.
 */
import { BringToFront, PanelRight, SendToBack, Trash2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, IconButton } from '../../components/common/Button.jsx';
import { IconToggle, SegmentedChoice, Swatches } from '../../components/common/Choice.jsx';
import { NumberField } from '../../components/common/Field.jsx';
import { Banner, Notice } from '../../components/common/Message.jsx';
import { placeAt, placeOf } from '../../services/marks/geometry.js';
import { letterStyle } from '../../services/marks/text.js';
import { changeMark, startEdits, useEditsStore } from '../../stores/edits-store.js';
import {
  FILL_COLORS,
  PEN_COLORS,
  selectMark,
  useReviewStore,
  WIDTHS,
} from '../../stores/review-store.js';
import { useWindowStore } from '../../stores/window-store.js';
import { classNames } from '../../utils/class-names.js';
import { removeMark } from '../review/review-actions.js';
import { arrange, changeLook, useChosenObject } from './edit-actions.js';
import { FontSelect, SizeSelect } from './EditToolbar.jsx';

/** @typedef {import('../../services/native/marks.js').Mark} Mark */

/**
 * Draws the panel, or nothing when another one is open or the person is not in Edit.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The document.
 * @returns {import('react').JSX.Element | null} The panel.
 */
export function EditPanel({ document: { id, mayEdit } }) {
  const { t } = useTranslation();
  const isShown = useWindowStore((state) => state.workspace === 'edit' && state.panel === null);
  const isOpen = useReviewStore((state) => state.isInspectorOpen);
  const tool = useReviewStore((state) => state.tool);
  const state = useEditsStore((state) => state[id]?.state);
  const problem = useEditsStore((state) => state[id]?.problem);
  const { object, isTop, isBottom } = useChosenObject(id);
  if (!isShown) return null;

  const toggle = (/** @type {boolean} */ isInspectorOpen) =>
    useReviewStore.setState({ isInspectorOpen });
  const nothing = object ? undefined : t('edit.nothingChosen');
  const forward = {
    icon: BringToFront,
    onPress: () => object && arrange(id, object, 1),
    unavailableReason: nothing ?? (isTop ? t('edit.isTop') : undefined),
  };
  const back = {
    icon: SendToBack,
    onPress: () => object && arrange(id, object, -1),
    unavailableReason: nothing ?? (isBottom ? t('edit.isBottom') : undefined),
  };
  const remove = {
    name: t('edit.remove'),
    icon: Trash2,
    onPress: () => object && removeMark(id, object.id),
    unavailableReason: nothing,
  };
  const title = object ? t(`review.kind.${object.kind}`) : t('edit.panel');
  return (
    <>
      <aside
        data-region
        aria-label={t('edit.panel')}
        className={classNames(
          'flex w-75 shrink-0 flex-col border-l border-line-divider bg-surface-panel',
          isOpen
            ? 'max-compact:absolute max-compact:inset-y-0 max-compact:right-11 max-compact:z-20 max-compact:shadow-popover'
            : 'max-compact:hidden',
        )}
      >
        <header className="flex min-h-11 items-center justify-between border-b border-line-divider pr-2 pl-4">
          <h2 className="text-title-s font-bold">{title}</h2>
          <span className="flex gap-1">
            {object && <IconButton {...remove} />}
            <IconButton
              name={t('control.close')}
              icon={X}
              onPress={() => toggle(false)}
              className="compact:hidden"
            />
          </span>
        </header>
        <div className="relative flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
          {!mayEdit && (
            <Notice tone="warning" title={t('edit.forbidden')} text={t('review.forbiddenText')} />
          )}
          {state === 'failed' && (
            <>
              <Notice
                tone="danger"
                title={t('edit.failed')}
                text={t(`error.${problem ?? 'INTERNAL'}`)}
              />
              <Button onPress={() => void startEdits(id)} className="self-start">
                {t('review.again')}
              </Button>
            </>
          )}
          {(object?.kind === 'cover' || tool === 'cover') && (
            <Notice tone="warning" title={t('edit.coverTitle')} text={t('edit.coverText')} />
          )}
          {object ? (
            <Properties key={object.id} id={id} object={object} />
          ) : (
            <>
              <p className="font-semibold">{t('edit.nothingChosen')}</p>
              <p className="text-secondary">{t('edit.howTo')}</p>
              <Notice tone="info" title={t('edit.limitTitle')} text={t('edit.limitText')} />
            </>
          )}
          {object && (
            <Group name={t('edit.arrange')}>
              <Button {...forward} className="flex-1">
                {t('edit.forward')}
              </Button>
              <Button {...back} className="flex-1">
                {t('edit.back')}
              </Button>
            </Group>
          )}
        </div>
      </aside>
      <div
        role="group"
        aria-label={t('edit.strip')}
        className="flex w-11 shrink-0 flex-col items-center gap-1 border-l border-line-divider bg-surface-panel py-2 compact:hidden"
      >
        <IconToggle name={t('edit.panel')} icon={PanelRight} isOn={isOpen} onChange={toggle} />
        <IconButton name={t('edit.forward')} size="large" {...forward} />
        <IconButton name={t('edit.back')} size="large" {...back} />
        <IconButton size="large" {...remove} />
      </div>
    </>
  );
}

/**
 * Says why the last picture was not added.
 *
 * @returns {import('react').JSX.Element | null} The message.
 */
export function PictureProblem() {
  const { t } = useTranslation();
  const problem = useReviewStore((state) => state.pictureProblem);
  if (!problem) return null;
  return (
    <Banner
      tone="danger"
      title={t('edit.pictureFailed')}
      text={t(problem === 'NOT_A_PICTURE' ? 'edit.notAPicture' : `error.${problem}`)}
      onClose={() => useReviewStore.setState({ pictureProblem: null })}
    />
  );
}

/**
 * Fields for the place, size and look of an object.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {Mark} props.object The object.
 * @returns {import('react').JSX.Element} The fields.
 */
function Properties({ id, object }) {
  const { t } = useTranslation();
  const { kind } = object;
  const place = placeOf(object);
  const isText = kind === 'textBox';
  const isShape = kind === 'rectangle' || kind === 'ellipse';
  const colorName = (/** @type {string} */ color) => ({
    color,
    label: t(`review.colors.${color}`),
  });
  const field = (/** @type {'x' | 'y' | 'width' | 'height'} */ name) => (
    <NumberField
      label={t(`edit.place.${name}`)}
      unit={t('edit.point')}
      value={place[name]}
      least={name === 'x' || name === 'y' ? 0 : 1}
      // The height of a text box follows from its words.
      onChange={
        isText && name === 'height'
          ? undefined
          : (value) => changeMark(id, placeAt(object, { [name]: value }))
      }
    />
  );
  return (
    <>
      <div className="flex gap-2.5">
        {field('x')}
        {field('y')}
      </div>
      {!object.line && (
        <div className="flex gap-2.5">
          {field('width')}
          {field('height')}
        </div>
      )}
      {isText && (
        <>
          <Button onPress={() => selectMark(object.id, true)}>{t('review.editWords')}</Button>
          <Group name={t('edit.font')}>
            <FontSelect
              value={object.font}
              onChange={(font) => changeLook(id, object, { font })}
              className="w-44"
            />
            <SizeSelect
              value={object.fontSize}
              onChange={(fontSize) => changeLook(id, object, { fontSize })}
            />
          </Group>
        </>
      )}
      {kind === 'cover' && (
        <Group name={t('review.color')}>
          <Swatches
            name={t('review.color')}
            colors={FILL_COLORS.map(colorName)}
            value={object.color}
            onChange={(cover) => changeLook(id, object, { cover })}
          />
        </Group>
      )}
      {kind !== 'cover' && kind !== 'image' && (
        <Group name={t(isText ? 'review.color' : 'edit.lineColor')}>
          <Swatches
            name={t(isText ? 'review.color' : 'edit.lineColor')}
            colors={PEN_COLORS.map(colorName)}
            value={object.color}
            onChange={(color) => changeLook(id, object, { color })}
          />
        </Group>
      )}
      {isShape && (
        <Group name={t('edit.fill')}>
          <Swatches
            name={t('edit.fill')}
            colors={[{ color: null, label: t('edit.noFill') }, ...FILL_COLORS.map(colorName)]}
            value={object.fill}
            onChange={(fill) => changeLook(id, object, { fill })}
          />
        </Group>
      )}
      {(isShape || object.line) && (
        <Group name={t('review.width')}>
          <SegmentedChoice
            name={t('review.width')}
            value={String(object.width)}
            options={WIDTHS.map((width) => ({
              value: String(width),
              label: t(`review.widths.${width}`),
            }))}
            onChange={(width) => changeLook(id, object, { width: Number(width) })}
          />
        </Group>
      )}
      {isText && (
        <Group name={t('edit.preview')}>
          <p
            className="w-full truncate rounded-control border border-line-divider bg-(--page-paper) px-3 py-2 forced-color-adjust-none"
            style={{ ...letterStyle(object), color: object.color, fontSize: 18 }}
          >
            {object.lines[0]}
          </p>
        </Group>
      )}
    </>
  );
}

/**
 * Controls with a name above them.
 *
 * @param {object} props
 * @param {string} props.name The name.
 * @param {import('react').ReactNode} props.children The controls.
 * @returns {import('react').JSX.Element} The group.
 */
function Group({ name, children }) {
  return (
    <div role="group" aria-label={name} className="flex flex-col gap-1">
      <span aria-hidden="true" className="text-small text-secondary">
        {name}
      </span>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  );
}
