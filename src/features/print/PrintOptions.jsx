/**
 * @file The choices of the print dialog (S19).
 */
import { CircleAlert, Printer, RefreshCw, Settings } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { Checkbox, RadioGroup, SegmentedChoice } from '../../components/common/Choice.jsx';
import { NumberField, Select, Stepper, TextField } from '../../components/common/Field.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { logProblem } from '../../services/native/log.js';
import { openPrinterSettings } from '../../services/native/printing.js';
import { PER_SHEET } from '../../services/print/layout.js';
import { PrinterState } from './PrinterState.jsx';

/**
 * @typedef {object} Options
 * @property {'all' | 'current' | 'range'} kind Which pages.
 * @property {string} range The typed pages.
 * @property {number} copies How many copies.
 * @property {import('../../services/native/printing.js').Sides | null} sides Which sides, or null for
 *   what is usual for the printer.
 * @property {'auto' | 'portrait' | 'landscape'} direction How the paper lies.
 * @property {'fit' | 'actual' | 'custom'} size How large the pages are.
 * @property {number} percent The size for `custom`.
 * @property {'comments' | 'document'} content Whether comments are printed.
 * @property {number} perSheet Pages on each side of paper.
 * @property {boolean} isGray Whether only black is used.
 */

/** @type {Readonly<Options>} */
export const FIRST_OPTIONS = Object.freeze({
  kind: 'all',
  range: '',
  copies: 1,
  sides: null,
  direction: 'auto',
  size: 'fit',
  percent: 100,
  content: 'comments',
  perSheet: 1,
  isGray: false,
});

const MOST_COPIES = 999;
const SIDES = /** @type {const} */ (['one', 'longEdge', 'shortEdge']);
const DIRECTIONS = /** @type {const} */ (['auto', 'portrait', 'landscape']);
const SIZES = /** @type {const} */ (['fit', 'actual', 'custom']);
const CONTENTS = /** @type {const} */ (['comments', 'document']);

/**
 * Draws the choices.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document A ready document.
 * @param {Options} props.options What is chosen.
 * @param {(change: Partial<Options>) => void} props.onChange Called with what changes.
 * @param {boolean} props.isRangeWrong Whether the typed pages cannot be used.
 * @param {import('./use-printers.js').Printers | null} props.printers The printers, or null when the
 *   print window of the system asks for them.
 * @param {import('./use-paper.js').PaperChoice} props.paper The paper.
 * @returns {import('react').JSX.Element} The choices.
 */
export function PrintOptions({ document, options, onChange, isRangeWrong, printers, paper }) {
  const { t } = useTranslation();
  const { pageCount, view } = document;
  const { kind, range, copies, direction, size, percent, content, perSheet, isGray } = options;
  const abilities = printers?.abilities;
  const canBoth = abilities?.hasBothSides ?? false;
  return (
    <>
      {printers && <PrinterChoice printers={printers} onChoose={() => onChange({ sides: null })} />}
      <div className="flex min-h-14 flex-wrap items-end justify-between gap-x-4">
        <Labelled label={t('print.pages')}>
          <RadioGroup
            name={t('print.pages')}
            isNameHidden
            value={kind}
            onChange={(kind) => onChange({ kind })}
            className="flex min-h-8 flex-wrap items-center gap-x-6"
            options={[
              { value: 'all', label: t('print.all', { count: pageCount }) },
              { value: 'current', label: t('print.current', { page: view.page }) },
              { value: 'range', label: t('print.range') },
            ]}
          />
        </Labelled>
        {kind === 'range' && (
          <div className="w-30">
            <TextField
              label={t('print.rangeLabel')}
              isLabelHidden
              value={range}
              placeholder={t('print.rangeExample')}
              onChange={(range) => onChange({ range })}
              hasFocus
              error={isRangeWrong ? t('print.rangeWrong', { count: pageCount }) : undefined}
            />
          </div>
        )}
      </div>
      {printers && (
        <div className="grid grid-cols-[6.5rem_1fr] gap-4">
          <Stepper
            label={t('print.copies')}
            lessName={t('print.oneLess')}
            moreName={t('print.oneMore')}
            value={copies}
            onChange={(copies) => onChange({ copies })}
            least={1}
            most={MOST_COPIES}
          />
          <Labelled label={t('print.sides')}>
            <Select
              name={t('print.sides')}
              className="w-full"
              value={canBoth ? (options.sides ?? abilities?.sides ?? 'one') : 'one'}
              onChange={(sides) => onChange({ sides })}
              options={
                canBoth || !abilities
                  ? (canBoth ? SIDES : SIDES.slice(0, 1)).map((value) => ({
                      value,
                      label: t(`print.sidesOf.${value}`),
                    }))
                  : [{ value: 'one', label: t('print.oneSideOnly') }]
              }
            />
          </Labelled>
        </div>
      )}
      <div className="grid grid-cols-2 gap-4">
        <Labelled label={t('print.paper')}>
          <Select
            name={t('print.paper')}
            className="w-full"
            value={paper.paper.id}
            onChange={paper.choose}
            options={paper.options}
          />
        </Labelled>
        <Labelled label={t('print.direction')}>
          <Select
            name={t('print.direction')}
            className="w-full"
            value={direction}
            onChange={(direction) => onChange({ direction })}
            options={DIRECTIONS.map((value) => ({ value, label: t(`print.directionOf.${value}`) }))}
          />
        </Labelled>
      </div>
      <Labelled label={t('print.size')}>
        {perSheet > 1 ? (
          <p className="flex min-h-8 items-center text-secondary">{t('print.sizeFitted')}</p>
        ) : (
          <>
            <SegmentedChoice
              name={t('print.size')}
              isWide
              value={size}
              onChange={(size) => onChange({ size })}
              options={SIZES.map((value) => ({ value, label: t(`print.sizeOf.${value}`) }))}
            />
            {size === 'custom' && (
              <div className="mt-1.5 flex max-w-52">
                <NumberField
                  label={t('print.percent')}
                  unit="%"
                  value={percent}
                  onChange={(percent) => onChange({ percent })}
                  least={10}
                  most={400}
                />
              </div>
            )}
          </>
        )}
      </Labelled>
      <div className="grid grid-cols-2 gap-4">
        <Labelled label={t('print.content')}>
          <Select
            name={t('print.content')}
            className="w-full"
            value={content}
            onChange={(content) => onChange({ content })}
            options={CONTENTS.map((value) => ({ value, label: t(`print.contentOf.${value}`) }))}
          />
        </Labelled>
        <Labelled label={t('print.perSheet')}>
          <Select
            name={t('print.perSheet')}
            className="w-full"
            value={String(perSheet)}
            onChange={(value) => onChange({ perSheet: Number(value) })}
            options={PER_SHEET.map((value) => ({ value: String(value), label: String(value) }))}
          />
        </Labelled>
      </div>
      <Checkbox isChecked={isGray} onChange={(isGray) => onChange({ isGray })}>
        {t('print.gray')}
      </Checkbox>
      {!printers && (
        <Notice tone="info" title={t('print.nextWindow')} text={t('print.nextWindowText')} />
      )}
    </>
  );
}

/**
 * Puts a visible name above a control that speaks its name itself.
 *
 * @param {object} props
 * @param {string} props.label The name.
 * @param {import('react').ReactNode} props.children The control.
 * @returns {import('react').JSX.Element} Both.
 */
function Labelled({ label, children }) {
  return (
    <div className="min-w-0">
      <p aria-hidden="true" className="mb-1.5 text-small font-semibold text-secondary">
        {label}
      </p>
      {children}
    </div>
  );
}

/**
 * The list of printers, or what to do when there is none.
 *
 * @param {object} props
 * @param {import('./use-printers.js').Printers} props.printers The printers.
 * @param {() => void} props.onChoose Called when another one is chosen.
 * @returns {import('react').JSX.Element} The list.
 */
function PrinterChoice({ printers, onChoose }) {
  const { t } = useTranslation();
  const [hasNoSettings, setHasNoSettings] = useState(false);
  const { list, printer, problem, choosePrinter, lookAgain } = printers;
  const openSettings = () =>
    openPrinterSettings().then(
      () => setHasNoSettings(false),
      (error) => {
        setHasNoSettings(true);
        return logProblem('print', error);
      },
    );
  const again = (
    <Button size="toolbar" icon={RefreshCw} onPress={lookAgain}>
      {t('print.again')}
    </Button>
  );
  return (
    <Labelled label={t('print.printer')}>
      {printer && list ? (
        <Select
          name={t('print.printer')}
          className="w-full"
          icon={Printer}
          value={printer.name}
          onChange={(name) => {
            choosePrinter(name);
            onChoose();
          }}
          options={list.map(({ name }) => ({ value: name, label: name }))}
          renderState={(name) => (
            <PrinterState state={list.find((item) => item.name === name)?.state ?? 'ready'} />
          )}
        />
      ) : (
        <p
          role="status"
          className="flex min-h-8 items-center gap-1.5 rounded-control border border-warning-base px-2.5 text-secondary"
        >
          <Printer size={16} aria-hidden="true" />
          {t(list ? 'print.noPrinter' : 'print.looking')}
        </p>
      )}
      {list && !printer && !problem && (
        <div className="mt-2.5 flex flex-col gap-2.5">
          <Notice
            tone="warning"
            title={t('print.noPrinterTitle')}
            text={t('print.noPrinterText')}
          />
          <div className="flex flex-wrap gap-2">
            <Button size="toolbar" icon={Settings} onPress={() => void openSettings()}>
              {t('print.settings')}
            </Button>
            {again}
          </div>
          <p role="alert" className="flex items-center gap-1.5 text-small empty:hidden">
            {hasNoSettings && (
              <>
                <CircleAlert size={14} aria-hidden="true" className="text-danger-base" />
                {t('print.settingsFailed')}
              </>
            )}
          </p>
        </div>
      )}
      {problem && (
        <div className="mt-2.5 flex flex-col items-start gap-2.5">
          <Notice tone="danger" title={t('print.printerFailed')} text={t(`error.${problem}`)} />
          {again}
        </div>
      )}
    </Labelled>
  );
}
