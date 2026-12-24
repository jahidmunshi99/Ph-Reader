/**
 * @file The dialog "Add visual signature" (S16): a typed, drawn or chosen picture of a signature. It
 * always says that it is not a digital signature.
 */
import '@fontsource/dancing-script/400.css';
import { PenLine } from 'lucide-react';
import { useRef, useState } from 'react';
import { Tab, TabList, TabPanel, Tabs } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { Checkbox, RadioGroup } from '../../components/common/Choice.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { TextField } from '../../components/common/Field.jsx';
import { Notice } from '../../components/common/Message.jsx';
import {
  drawSignature,
  FAMILIES,
  pathOf,
  rememberedSignature,
  rememberSignature,
  toBase64,
} from '../../services/marks/drawn-signature.js';
import { typeOf } from '../../services/marks/pictures.js';
import { logProblem } from '../../services/native/log.js';
import { pickPicture } from '../../services/native/pictures.js';
import { showDialog } from '../../stores/window-store.js';
import { placePicture } from '../edit/edit-actions.js';

/** @typedef {import('../../services/marks/drawn-signature.js').VisualSignature} VisualSignature */

const PARTS = /** @type {const} */ (['typed', 'drawn', 'image']);
const STYLES = /** @type {const} */ (['script', 'plain']);
const COLORS = /** @type {const} */ ([
  { name: 'black', color: '#111418' },
  { name: 'blue', color: '#1f3a93' },
]);
/** Size of the field for drawing. */
const PAPER = /** @type {const} */ ([560, 170]);
/** The most space on the page in points. */
const LARGEST = /** @type {[number, number]} */ ([200, 80]);

/**
 * Draws the dialog.
 *
 * @returns {import('react').JSX.Element} The dialog.
 */
export function VisualSignatureDialog() {
  const { t } = useTranslation();
  const [first] = useState(rememberedSignature);
  const [part, setPart] = useState(/** @type {VisualSignature['type']} */ (first?.type ?? 'typed'));
  const [text, setText] = useState(first?.type === 'typed' ? first.text : '');
  const [style, setStyle] = useState(first?.type === 'typed' ? first.style : 'script');
  const [color, setColor] = useState(first && 'color' in first ? first.color : COLORS[0].color);
  const [lines, setLines] = useState(first?.type === 'drawn' ? first.lines : []);
  const [image, setImage] = useState(first?.type === 'image' ? first.data : null);
  const [isKept, setIsKept] = useState(first !== null);
  const [problem, setProblem] = useState(/** @type {string | null} */ (null));

  const close = () => showDialog(null);
  const isEmpty = { typed: text.trim() === '', drawn: lines.length === 0, image: image === null };
  const place = async () => {
    /** @type {VisualSignature} */
    const signature =
      part === 'typed'
        ? { type: part, text: text.trim(), style, color }
        : part === 'drawn'
          ? { type: part, lines, color }
          : { type: part, data: image ?? '' };
    try {
      const file = await drawSignature(signature);
      rememberSignature(isKept ? signature : null);
      close();
      await placePicture(() => Promise.resolve(file), LARGEST);
    } catch (error) {
      setProblem('INTERNAL');
      void logProblem('signature', error);
    }
  };
  const choose = async () => {
    setProblem(null);
    try {
      const file = await pickPicture();
      if (!file) return;
      if (typeOf(file)) setImage(toBase64(file));
      else setProblem('NOT_A_PICTURE');
    } catch (error) {
      setProblem(/** @type {{ code?: string }} */ (error).code ?? 'INTERNAL');
      void logProblem('signature', error);
    }
  };
  const look = (
    <RadioGroup
      name={t('visualSignature.color')}
      options={COLORS.map((item) => ({
        value: item.color,
        label: t(`visualSignature.colors.${item.name}`),
      }))}
      value={color}
      onChange={setColor}
      className="flex gap-4"
    />
  );
  return (
    <Dialog
      isOpen
      onClose={close}
      title={t('visualSignature.title')}
      icon={PenLine}
      width="medium"
      actions={
        <>
          <Button onPress={close}>{t('control.cancel')}</Button>
          <Button
            look="primary"
            onPress={() => void place()}
            unavailableReason={isEmpty[part] ? t(`visualSignature.first.${part}`) : undefined}
          >
            {t('visualSignature.place')}
          </Button>
        </>
      }
    >
      <Notice
        tone="warning"
        title={t('visualSignature.notDigital')}
        text={t('visualSignature.notDigitalText')}
      />
      <Tabs
        selectedKey={part}
        onSelectionChange={(key) => setPart(PARTS.find((item) => item === key) ?? 'typed')}
        className="mt-2"
      >
        <TabList
          aria-label={t('visualSignature.title')}
          className="flex gap-x-1 border-b border-line-divider"
        >
          {PARTS.map((item) => (
            <Tab
              key={item}
              id={item}
              className="focus-ring -mb-px cursor-default border-b-2 border-transparent px-3 py-2 text-secondary data-hovered:text-primary data-selected:border-accent-base data-selected:font-semibold data-selected:text-accent-base"
            >
              {t(`visualSignature.part.${item}`)}
            </Tab>
          ))}
        </TabList>
        <TabPanel id={part} className="flex min-h-72 flex-col gap-3 pt-3.5 outline-none">
          {part === 'typed' && (
            <>
              <TextField
                label={t('visualSignature.name')}
                value={text}
                onChange={(next) => setText(next.slice(0, 200))}
              />
              <div className="signature-paper grid h-28 place-content-center overflow-hidden px-4">
                <span
                  aria-hidden="true"
                  className="text-[2.75rem] whitespace-nowrap"
                  style={{ fontFamily: FAMILIES[style], color }}
                >
                  {text}
                </span>
              </div>
              <div className="flex flex-wrap gap-x-10 gap-y-3">
                <RadioGroup
                  name={t('visualSignature.style')}
                  options={STYLES.map((value) => ({
                    value,
                    label: t(`visualSignature.styles.${value}`),
                  }))}
                  value={style}
                  onChange={setStyle}
                  className="flex gap-4"
                />
                {look}
              </div>
            </>
          )}
          {part === 'drawn' && (
            <>
              <p className="text-secondary">{t('visualSignature.drawHere')}</p>
              <Paper lines={lines} color={color} onChange={setLines} />
              <div className="flex flex-wrap items-end justify-between gap-3">
                {look}
                <Button
                  onPress={() => setLines([])}
                  unavailableReason={isEmpty.drawn ? t('visualSignature.first.drawn') : undefined}
                >
                  {t('visualSignature.clear')}
                </Button>
              </div>
            </>
          )}
          {part === 'image' && (
            <>
              <div className="signature-paper grid h-42 place-content-center overflow-hidden p-3">
                {image ? (
                  <img
                    src={`data:;base64,${image}`}
                    alt={t('visualSignature.chosen')}
                    className="max-h-36 max-w-full object-contain"
                  />
                ) : (
                  <span className="text-[#5b6470]">{t('visualSignature.noImage')}</span>
                )}
              </div>
              <Button className="self-start" onPress={() => void choose()}>
                {t('visualSignature.choose')}
              </Button>
            </>
          )}
          <Checkbox isChecked={isKept} onChange={setIsKept}>
            {t('visualSignature.keep')}
          </Checkbox>
        </TabPanel>
      </Tabs>
      <div role="alert" className="mt-3 empty:hidden">
        {problem && (
          <Notice tone="danger" title={t('visualSignature.failed')} text={t(`error.${problem}`)} />
        )}
      </div>
    </Dialog>
  );
}

/**
 * The field for drawing with the mouse, a pen or a finger. The keyboard has the other two ways.
 *
 * @param {object} props
 * @param {[number, number][][]} props.lines What was drawn.
 * @param {string} props.color Its colour.
 * @param {(lines: [number, number][][]) => void} props.onChange Called with one more line.
 * @returns {import('react').JSX.Element} The field.
 */
function Paper({ lines, color, onChange }) {
  const { t } = useTranslation();
  const line = useRef(/** @type {[number, number][] | null} */ (null));
  const [draft, setDraft] = useState(/** @type {[number, number][]} */ ([]));
  const add = (/** @type {import('react').PointerEvent} */ event) => {
    const box = event.currentTarget.getBoundingClientRect();
    const scale = PAPER[0] / box.width;
    const round = (/** @type {number} */ value) => Math.round(value * scale * 10) / 10;
    line.current?.push([round(event.clientX - box.left), round(event.clientY - box.top)]);
    setDraft([...(line.current ?? [])]);
  };
  const finish = () => {
    if (line.current) onChange([...lines, line.current]);
    line.current = null;
    setDraft([]);
  };
  return (
    <svg
      role="img"
      aria-label={t(lines.length > 0 ? 'visualSignature.drawn' : 'visualSignature.paper')}
      viewBox={`0 0 ${PAPER.join(' ')}`}
      className="signature-paper w-full cursor-crosshair touch-none"
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        line.current = [];
        add(event);
      }}
      onPointerMove={(event) => {
        if (line.current) add(event);
      }}
      onPointerUp={finish}
      onPointerCancel={finish}
    >
      {[...lines, draft].map((points, index) => (
        <path
          key={index}
          d={pathOf(points)}
          fill="none"
          stroke={color}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}
