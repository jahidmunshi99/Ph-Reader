/**
 * @file The controls of the Print section in Settings (S20): what the print dialog begins with.
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SegmentedChoice, Switch } from '../../components/common/Choice.jsx';
import { Select, Stepper } from '../../components/common/Field.jsx';
import { logProblem } from '../../services/native/log.js';
import { listPrinters } from '../../services/native/printing.js';
import { PER_SHEET } from '../../services/print/layout.js';
import { paperLabel, USUAL_PAPERS } from '../../services/print/papers.js';
import { changeSettings, useSettingsStore } from '../../stores/settings-store.js';
import { CONTENTS, DIRECTIONS, MOST_COPIES } from '../print/PrintOptions.jsx';

/** @typedef {import('../../services/native/settings.js').PrintSettings} PrintSettings */

/** Stands for the usual printer in the list. No printer can have an empty name. */
const USUAL = '';

/**
 * Lists the choices in the order of the page.
 *
 * @param {boolean} isDirect Whether PhReader talks to the printer itself, and not the print window of
 *   the system.
 * @returns {(keyof PrintSettings)[]} The choices.
 */
export function printChoices(isDirect) {
  /** @type {(keyof PrintSettings)[]} */
  const shared = ['paper', 'direction', 'size', 'content', 'perSheet', 'isGray'];
  return isDirect ? ['printer', 'copies', 'sides', ...shared] : shared;
}

/**
 * Draws the control of one choice.
 *
 * @param {object} props
 * @param {keyof PrintSettings} props.id Which one.
 * @returns {import('react').JSX.Element} The control.
 */
export function PrintControl({ id }) {
  const { t } = useTranslation();
  const print = useSettingsStore((state) => state.settings.print);
  const change = (/** @type {Partial<PrintSettings>} */ next) =>
    void changeSettings({ print: { ...useSettingsStore.getState().settings.print, ...next } });
  const about = { name: t(`settings.print.${id}.name`), descriptionId: `print-${id}-text` };
  switch (id) {
    case 'printer':
      return <PrinterChoice {...about} value={print.printer} onChange={change} />;
    case 'copies':
      return (
        <div className="w-28 shrink-0">
          <Stepper
            label={about.name}
            isLabelHidden
            lessName={t('print.oneLess')}
            moreName={t('print.oneMore')}
            value={print.copies}
            onChange={(copies) => change({ copies })}
            least={1}
            most={MOST_COPIES}
          />
        </div>
      );
    case 'sides':
      return (
        <Select
          {...about}
          value={print.sides}
          onChange={(sides) => change({ sides })}
          options={[
            { value: 'printer', label: t('settings.print.sides.printer') },
            .../** @type {const} */ (['one', 'longEdge', 'shortEdge']).map((value) => ({
              value,
              label: t(`print.sidesOf.${value}`),
            })),
          ]}
        />
      );
    case 'paper':
      return (
        <Select
          {...about}
          value={print.paper}
          onChange={(paper) => change({ paper })}
          options={[
            { value: 'printer', label: t('settings.print.paper.printer') },
            ...USUAL_PAPERS.map((paper) => ({
              value: /** @type {PrintSettings['paper']} */ (paper.id),
              label: paperLabel(paper),
            })),
          ]}
        />
      );
    case 'direction':
      return (
        <Select
          {...about}
          value={print.direction}
          onChange={(direction) => change({ direction })}
          options={DIRECTIONS.map((value) => ({ value, label: t(`print.directionOf.${value}`) }))}
        />
      );
    case 'size':
      return (
        <SegmentedChoice
          {...about}
          value={print.size}
          onChange={(size) => change({ size })}
          options={
            /** @type {const} */ (['fit', 'actual']).map((value) => ({
              value,
              label: t(`print.sizeOf.${value}`),
            }))
          }
        />
      );
    case 'content':
      return (
        <Select
          {...about}
          value={print.content}
          onChange={(content) => change({ content })}
          options={CONTENTS.map((value) => ({ value, label: t(`print.contentOf.${value}`) }))}
        />
      );
    case 'perSheet':
      return (
        <Select
          {...about}
          value={String(print.perSheet)}
          onChange={(value) => {
            const perSheet = PER_SHEET.find((count) => String(count) === value);
            if (perSheet) change({ perSheet });
          }}
          options={PER_SHEET.map((value) => ({ value: String(value), label: String(value) }))}
        />
      );
    default:
      return <Switch {...about} isOn={print.isGray} onChange={(isGray) => change({ isGray })} />;
  }
}

/**
 * The printers of this computer, with the one that is chosen even when it is gone.
 *
 * @param {object} props
 * @param {string} props.name Spoken name.
 * @param {string} props.descriptionId Element that explains it.
 * @param {string | null} props.value The chosen one, or null for the usual one.
 * @param {(change: { printer: string | null }) => void} props.onChange Called with the new choice.
 * @returns {import('react').JSX.Element} The list.
 */
function PrinterChoice({ name, descriptionId, value, onChange }) {
  const { t } = useTranslation();
  const [printers, setPrinters] = useState(/** @type {string[] | null} */ (null));
  useEffect(() => {
    let isHere = true;
    listPrinters().then(
      (list) => isHere && setPrinters(list.map((printer) => printer.name)),
      (error) => logProblem('settings', error),
    );
    return () => {
      isHere = false;
    };
  }, []);
  const names = printers ?? [];
  const options = names.map((name) => ({ value: name, label: name }));
  if (value !== null && !names.includes(value)) {
    const label = printers ? t('settings.print.printer.gone', { name: value }) : value;
    options.push({ value, label });
  }
  return (
    <Select
      name={name}
      descriptionId={descriptionId}
      value={value ?? USUAL}
      onChange={(next) => onChange({ printer: next === USUAL ? null : next })}
      options={[{ value: USUAL, label: t('settings.print.printer.usual') }, ...options]}
    />
  );
}
